const Loan = require('../models/Loan');
const Reservation = require('../models/Reservation');

class LoanController {
  // Créer un nouveau prêt
  async createLoan(req, res) {
    try {
      const { book_copy_id, loan_duration_days } = req.body;
      const user_id = req.user.id;

      const loan = await Loan.create({
        user_id,
        book_copy_id,
        loan_duration_days
      });

      res.status(201).json({
        success: true,
        message: 'Prêt créé avec succès',
        data: loan
      });
    } catch (error) {
      console.error('Erreur lors de la création du prêt:', error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de la création du prêt';

      if (error.message.includes('non trouvé') || 
          error.message.includes('pas disponible') ||
          error.message.includes('maximum de prêts')) {
        statusCode = 400;
        errorMessage = error.message;
      }

      res.status(statusCode).json({
        success: false,
        error: errorMessage,
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Retourner un prêt
  async returnLoan(req, res) {
    try {
      const { id } = req.params;
      
      const result = await Loan.returnLoan(id);

      res.json({
        success: true,
        message: 'Livre retourné avec succès',
        data: result
      });
    } catch (error) {
      console.error(`Erreur lors du retour du prêt ${req.params.id}:`, error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors du retour du prêt';

      if (error.message.includes('non trouvé') || 
          error.message.includes('pas actif')) {
        statusCode = 400;
        errorMessage = error.message;
      }

      res.status(statusCode).json({
        success: false,
        error: errorMessage,
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Renouveler un prêt
  async renewLoan(req, res) {
    try {
      const { id } = req.params;
      const { additional_days } = req.body;

      const loan = await Loan.renewLoan(id, additional_days);

      res.json({
        success: true,
        message: 'Prêt renouvelé avec succès',
        data: loan
      });
    } catch (error) {
      console.error(`Erreur lors du renouvellement du prêt ${req.params.id}:`, error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors du renouvellement du prêt';

      if (error.message.includes('non trouvé') || 
          error.message.includes('ne peuvent être renouvelés') ||
          error.message.includes('maximum de renouvellements')) {
        statusCode = 400;
        errorMessage = error.message;
      }

      res.status(statusCode).json({
        success: false,
        error: errorMessage,
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Obtenir les prêts de l'utilisateur connecté
  async getUserLoans(req, res) {
    try {
      const userId = req.user.id;
      const { status, page = 1, limit = 10 } = req.query;

      const loans = await Loan.findByUser(userId, {
        status,
        page: parseInt(page),
        limit: parseInt(limit)
      });

      res.json({
        success: true,
        count: loans.length,
        data: loans,
        page: parseInt(page),
        limit: parseInt(limit)
      });
    } catch (error) {
      console.error('Erreur lors de la récupération des prêts:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Obtenir les prêts en retard (admin seulement)
  async getOverdueLoans(req, res) {
    try {
      const loans = await Loan.findOverdue();

      res.json({
        success: true,
        count: loans.length,
        data: loans
      });
    } catch (error) {
      console.error('Erreur lors de la récupération des prêts en retard:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Statistiques des prêts
  async getLoanStats(req, res) {
    try {
      const stats = await Loan.getStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Erreur lors de la récupération des statistiques des prêts:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
}

module.exports = new LoanController();