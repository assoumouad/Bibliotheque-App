const db = require('../config/database');

class Loan {
  // Créer un nouveau prêt
  static async create(loanData) {
    const { user_id, book_copy_id, loan_duration_days = 14 } = loanData;

    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Vérifier que l'exemplaire est disponible
      const copyCheck = await client.query(
        'SELECT status FROM book_copies WHERE id = $1 FOR UPDATE',
        [book_copy_id]
      );

      if (copyCheck.rowCount === 0) {
        throw new Error('Exemplaire non trouvé');
      }

      if (copyCheck.rows[0].status !== 'available') {
        throw new Error('Cet exemplaire n\'est pas disponible');
      }

      // Vérifier que l'utilisateur n'a pas dépassé le nombre maximum de prêts
      const userCheck = await client.query(
        `SELECT max_loans, 
                (SELECT COUNT(*) FROM loans WHERE user_id = $1 AND status IN ('active', 'overdue')) as current_loans
         FROM users WHERE id = $1`,
        [user_id]
      );

      if (userCheck.rowCount === 0) {
        throw new Error('Utilisateur non trouvé');
      }

      const { max_loans, current_loans } = userCheck.rows[0];
      if (current_loans >= max_loans) {
        throw new Error('Nombre maximum de prêts atteint');
      }

      // Calculer les dates
      const loan_date = new Date();
      const due_date = new Date(loan_date);
      due_date.setDate(due_date.getDate() + loan_duration_days);

      // Créer le prêt
      const loanResult = await client.query(
        `INSERT INTO loans (user_id, book_copy_id, loan_date, due_date, status)
         VALUES ($1, $2, $3, $4, 'active')
         RETURNING *`,
        [user_id, book_copy_id, loan_date, due_date]
      );

      // Mettre à jour le statut de l'exemplaire
      await client.query(
        'UPDATE book_copies SET status = $1 WHERE id = $2',
        ['borrowed', book_copy_id]
      );

      await client.query('COMMIT');
      return loanResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors de la création du prêt:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Retourner un prêt
  static async returnLoan(loanId) {
    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Récupérer le prêt
      const loanResult = await client.query(
        'SELECT * FROM loans WHERE id = $1 FOR UPDATE',
        [loanId]
      );

      if (loanResult.rowCount === 0) {
        throw new Error('Prêt non trouvé');
      }

      const loan = loanResult.rows[0];

      if (loan.status !== 'active') {
        throw new Error('Ce prêt n\'est pas actif');
      }

      // Mettre à jour le prêt
      const return_date = new Date();
      let status = 'returned';

      // Vérifier si en retard
      if (return_date > new Date(loan.due_date)) {
        status = 'overdue_returned';
      }

      const updateResult = await client.query(
        `UPDATE loans 
         SET return_date = $1, status = $2 
         WHERE id = $3
         RETURNING *`,
        [return_date, status, loanId]
      );

      // Libérer l'exemplaire
      await client.query(
        'UPDATE book_copies SET status = $1 WHERE id = $2',
        ['available', loan.book_copy_id]
      );

      // Calculer l'amende si en retard
      let fineAmount = 0;
      if (status === 'overdue_returned') {
        const daysLate = Math.ceil((return_date - new Date(loan.due_date)) / (1000 * 60 * 60 * 24));
        fineAmount = daysLate * 0.50; // 0.50€ par jour de retard

        await client.query(
          `INSERT INTO fines (user_id, loan_id, amount, reason, status)
           VALUES ($1, $2, $3, $4, 'unpaid')`,
          [loan.user_id, loanId, fineAmount, `Retard de ${daysLate} jours`]
        );
      }

      await client.query('COMMIT');
      
      return {
        loan: updateResult.rows[0],
        fine_amount: fineAmount
      };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors du retour du prêt:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Renouveler un prêt
  static async renewLoan(loanId, additionalDays = 14) {
    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Récupérer le prêt
      const loanResult = await client.query(
        'SELECT * FROM loans WHERE id = $1 FOR UPDATE',
        [loanId]
      );

      if (loanResult.rowCount === 0) {
        throw new Error('Prêt non trouvé');
      }

      const loan = loanResult.rows[0];

      if (loan.status !== 'active') {
        throw new Error('Seuls les prêts actifs peuvent être renouvelés');
      }

      if (loan.renewed_count >= 2) { // Limite de renouvellements
        throw new Error('Nombre maximum de renouvellements atteint');
      }

      // Calculer la nouvelle date de retour
      const newDueDate = new Date(loan.due_date);
      newDueDate.setDate(newDueDate.getDate() + additionalDays);

      // Mettre à jour le prêt
      const updateResult = await client.query(
        `UPDATE loans 
         SET due_date = $1, renewed_count = renewed_count + 1 
         WHERE id = $2
         RETURNING *`,
        [newDueDate, loanId]
      );

      await client.query('COMMIT');
      return updateResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors du renouvellement du prêt:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Trouver les prêts d'un utilisateur
  static async findByUser(userId, options = {}) {
    const { status, page = 1, limit = 10 } = options;
    
    let query = `
      SELECT 
        l.*,
        b.title,
        b.isbn,
        bc.barcode,
        CONCAT(u.first_name, ' ', u.last_name) as user_name
      FROM loans l
      JOIN book_copies bc ON l.book_copy_id = bc.id
      JOIN books b ON bc.book_id = b.id
      JOIN users u ON l.user_id = u.id
      WHERE l.user_id = $1
    `;
    
    const params = [userId];
    let paramCount = 2;

    if (status) {
      query += ` AND l.status = $${paramCount}`;
      params.push(status);
      paramCount++;
    }

    query += ` ORDER BY l.loan_date DESC`;

    // Pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(limit, offset);

    try {
      const result = await db.query(query, params);
      return result.rows;
    } catch (error) {
      console.error(`Erreur lors de la recherche des prêts de l'utilisateur ${userId}:`, error);
      throw error;
    }
  }

  // Trouver les prêts en retard
  static async findOverdue() {
    try {
      const result = await db.query(
        `SELECT 
          l.*,
          b.title,
          bc.barcode,
          CONCAT(u.first_name, ' ', u.last_name) as user_name,
          u.email
         FROM loans l
         JOIN book_copies bc ON l.book_copy_id = bc.id
         JOIN books b ON bc.book_id = b.id
         JOIN users u ON l.user_id = u.id
         WHERE l.status = 'active' 
           AND l.due_date < CURRENT_DATE
         ORDER BY l.due_date`
      );

      return result.rows;
    } catch (error) {
      console.error('Erreur lors de la recherche des prêts en retard:', error);
      throw error;
    }
  }

  // Statistiques des prêts
  static async getStats() {
    try {
      const totalLoans = await db.query('SELECT COUNT(*) FROM loans');
      const activeLoans = await db.query("SELECT COUNT(*) FROM loans WHERE status = 'active'");
      const overdueLoans = await db.query(
        "SELECT COUNT(*) FROM loans WHERE status = 'active' AND due_date < CURRENT_DATE"
      );

      return {
        total_loans: parseInt(totalLoans.rows[0].count),
        active_loans: parseInt(activeLoans.rows[0].count),
        overdue_loans: parseInt(overdueLoans.rows[0].count)
      };
    } catch (error) {
      console.error('Erreur lors de la récupération des statistiques des prêts:', error);
      throw error;
    }
  }
}

module.exports = Loan;