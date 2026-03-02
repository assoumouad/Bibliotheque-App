const db = require('../config/database');

class Reservation {
  // Créer une réservation
  static async create(reservationData) {
    const { user_id, book_id } = reservationData;

    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Vérifier si le livre a des exemplaires disponibles
      const availableCopies = await client.query(
        `SELECT COUNT(*) as count 
         FROM book_copies 
         WHERE book_id = $1 AND status = 'available'`,
        [book_id]
      );

      if (parseInt(availableCopies.rows[0].count) > 0) {
        throw new Error('Des exemplaires sont disponibles. Prêt direct recommandé.');
      }

      // Vérifier si l'utilisateur a déjà une réservation active pour ce livre
      const existingReservation = await client.query(
        `SELECT id 
         FROM reservations 
         WHERE user_id = $1 AND book_id = $2 AND status = 'pending'`,
        [user_id, book_id]
      );

      if (existingReservation.rowCount > 0) {
        throw new Error('Vous avez déjà une réservation en attente pour ce livre');
      }

      // Vérifier le nombre maximum de réservations
      const userReservations = await client.query(
        `SELECT COUNT(*) as count 
         FROM reservations 
         WHERE user_id = $1 AND status = 'pending'`,
        [user_id]
      );

      if (parseInt(userReservations.rows[0].count) >= 3) { // Limite de 3 réservations
        throw new Error('Nombre maximum de réservations atteint');
      }

      // Calculer la date d'expiration (7 jours)
      const expiry_date = new Date();
      expiry_date.setDate(expiry_date.getDate() + 7);

      // Calculer la priorité (dernière position dans la file)
      const lastReservation = await client.query(
        `SELECT COALESCE(MAX(priority), 0) as max_priority 
         FROM reservations 
         WHERE book_id = $1 AND status = 'pending'`,
        [book_id]
      );

      const priority = lastReservation.rows[0].max_priority + 1;

      // Créer la réservation
      const result = await client.query(
        `INSERT INTO reservations (user_id, book_id, priority, expiry_date, status)
         VALUES ($1, $2, $3, $4, 'pending')
         RETURNING *`,
        [user_id, book_id, priority, expiry_date]
      );

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors de la création de la réservation:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Annuler une réservation
  static async cancel(reservationId, userId) {
    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Vérifier que la réservation appartient à l'utilisateur
      const reservation = await client.query(
        'SELECT * FROM reservations WHERE id = $1 FOR UPDATE',
        [reservationId]
      );

      if (reservation.rowCount === 0) {
        throw new Error('Réservation non trouvée');
      }

      if (reservation.rows[0].user_id !== userId && reservation.rows[0].user_id !== null) {
        throw new Error('Vous ne pouvez pas annuler cette réservation');
      }

      // Annuler la réservation
      const result = await client.query(
        `UPDATE reservations 
         SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP 
         WHERE id = $1
         RETURNING *`,
        [reservationId]
      );

      // Réorganiser les priorités des autres réservations pour ce livre
      if (result.rows[0].status === 'pending') {
        await client.query(
          `UPDATE reservations 
           SET priority = priority - 1 
           WHERE book_id = $1 
             AND status = 'pending' 
             AND priority > $2`,
          [result.rows[0].book_id, result.rows[0].priority]
        );
      }

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors de l\'annulation de la réservation:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Convertir une réservation en prêt (quand un exemplaire devient disponible)
  static async fulfill(reservationId) {
    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Récupérer la réservation
      const reservation = await client.query(
        'SELECT * FROM reservations WHERE id = $1 FOR UPDATE',
        [reservationId]
      );

      if (reservation.rowCount === 0) {
        throw new Error('Réservation non trouvée');
      }

      const resData = reservation.rows[0];

      if (resData.status !== 'pending') {
        throw new Error('Cette réservation ne peut pas être honorée');
      }

      // Trouver un exemplaire disponible pour ce livre
      const availableCopy = await client.query(
        `SELECT id 
         FROM book_copies 
         WHERE book_id = $1 AND status = 'available' 
         LIMIT 1 FOR UPDATE`,
        [resData.book_id]
      );

      if (availableCopy.rowCount === 0) {
        throw new Error('Aucun exemplaire disponible pour honorer cette réservation');
      }

      const bookCopyId = availableCopy.rows[0].id;

      // Créer le prêt
      const loanResult = await client.query(
        `INSERT INTO loans (user_id, book_copy_id, loan_date, due_date, status)
         VALUES ($1, $2, CURRENT_DATE, CURRENT_DATE + INTERVAL '14 days', 'active')
         RETURNING *`,
        [resData.user_id, bookCopyId]
      );

      // Mettre à jour l'exemplaire
      await client.query(
        'UPDATE book_copies SET status = $1 WHERE id = $2',
        ['borrowed', bookCopyId]
      );

      // Mettre à jour la réservation
      await client.query(
        `UPDATE reservations 
         SET status = 'fulfilled', fulfilled_at = CURRENT_TIMESTAMP, loan_id = $1 
         WHERE id = $2
         RETURNING *`,
        [loanResult.rows[0].id, reservationId]
      );

      // Réorganiser les priorités des autres réservations
      await client.query(
        `UPDATE reservations 
         SET priority = priority - 1 
         WHERE book_id = $1 
           AND status = 'pending' 
           AND priority > $2`,
        [resData.book_id, resData.priority]
      );

      await client.query('COMMIT');

      return {
        reservation: reservation.rows[0],
        loan: loanResult.rows[0]
      };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors de l\'honor de la réservation:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Trouver les réservations d'un utilisateur
  static async findByUser(userId, options = {}) {
    const { status, page = 1, limit = 10 } = options;
    
    let query = `
      SELECT 
        r.*,
        b.title,
        b.isbn,
        CONCAT(u.first_name, ' ', u.last_name) as user_name
      FROM reservations r
      JOIN books b ON r.book_id = b.id
      JOIN users u ON r.user_id = u.id
      WHERE r.user_id = $1
    `;
    
    const params = [userId];
    let paramCount = 2;

    if (status) {
      query += ` AND r.status = $${paramCount}`;
      params.push(status);
      paramCount++;
    }

    query += ` ORDER BY r.priority, r.reservation_date`;

    // Pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(limit, offset);

    try {
      const result = await db.query(query, params);
      return result.rows;
    } catch (error) {
      console.error(`Erreur lors de la recherche des réservations de l'utilisateur ${userId}:`, error);
      throw error;
    }
  }

  // Trouver les réservations pour un livre
  static async findByBook(bookId, options = {}) {
    const { status = 'pending', page = 1, limit = 10 } = options;
    
    const query = `
      SELECT 
        r.*,
        b.title,
        CONCAT(u.first_name, ' ', u.last_name) as user_name,
        u.email
      FROM reservations r
      JOIN books b ON r.book_id = b.id
      JOIN users u ON r.user_id = u.id
      WHERE r.book_id = $1 AND r.status = $2
      ORDER BY r.priority, r.reservation_date
      LIMIT $3 OFFSET $4
    `;

    const offset = (page - 1) * limit;

    try {
      const result = await db.query(query, [bookId, status, limit, offset]);
      return result.rows;
    } catch (error) {
      console.error(`Erreur lors de la recherche des réservations du livre ${bookId}:`, error);
      throw error;
    }
  }

  // Vérifier les réservations expirées
  static async checkExpired() {
    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Marquer les réservations expirées
      const result = await client.query(
        `UPDATE reservations 
         SET status = 'expired', expiry_date = CURRENT_TIMESTAMP 
         WHERE status = 'pending' AND expiry_date < CURRENT_DATE
         RETURNING *`
      );

      // Réorganiser les priorités pour chaque livre concerné
      const expiredByBook = {};

      result.rows.forEach(reservation => {
        if (!expiredByBook[reservation.book_id]) {
          expiredByBook[reservation.book_id] = [];
        }
        expiredByBook[reservation.book_id].push(reservation.priority);
      });

      // Pour chaque livre, réorganiser les priorités
      for (const [bookId, priorities] of Object.entries(expiredByBook)) {
        const maxPriority = Math.max(...priorities);
        
        for (let i = 1; i <= maxPriority; i++) {
          if (priorities.includes(i)) {
            await client.query(
              `UPDATE reservations 
               SET priority = priority - 1 
               WHERE book_id = $1 
                 AND status = 'pending' 
                 AND priority > $2`,
              [bookId, i]
            );
          }
        }
      }

      await client.query('COMMIT');
      return result.rows;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors de la vérification des réservations expirées:', error);
      throw error;
    } finally {
      client.release();
    }
  }
}

module.exports = Reservation;