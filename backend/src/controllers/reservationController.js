const Reservation = require('../models/Reservation');

class ReservationController {
  // Créer une réservation
  async createReservation(req, res) {
    try {
      const { book_id } = req.body;
      const user_id = req.user.id;

      const reservation = await Reservation.create({
        user_id,
        book_id
      });

      res.status(201).json({
        success: true,
        message: 'Réservation créée avec succès',
        data: reservation
      });
    } catch (error) {
      console.error('Erreur lors de la création de la réservation:', error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de la création de la réservation';

      if (error.message.includes('disponibles') || 
          error.message.includes('déjà une réservation') ||
          error.message.includes('maximum de réservations')) {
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

  // Annuler une réservation
  async cancelReservation(req, res) {
    try {
      const { id } = req.params;
      const user_id = req.user.id;

      const reservation = await Reservation.cancel(id, user_id);

      res.json({
        success: true,
        message: 'Réservation annulée avec succès',
        data: reservation
      });
    } catch (error) {
      console.error(`Erreur lors de l'annulation de la réservation ${req.params.id}:`, error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de l\'annulation de la réservation';

      if (error.message.includes('non trouvée') || 
          error.message.includes('ne pouvez pas annuler')) {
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

  // Honorer une réservation (quand un exemplaire devient disponible)
  async fulfillReservation(req, res) {
    try {
      const { id } = req.params;

      const result = await Reservation.fulfill(id);

      res.json({
        success: true,
        message: 'Réservation honorée avec succès',
        data: result
      });
    } catch (error) {
      console.error(`Erreur lors de l'honor de la réservation ${req.params.id}:`, error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de l\'honor de la réservation';

      if (error.message.includes('non trouvée') || 
          error.message.includes('ne peut pas être honorée') ||
          error.message.includes('Aucun exemplaire disponible')) {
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

  // Obtenir les réservations de l'utilisateur connecté
  async getUserReservations(req, res) {
    try {
      const userId = req.user.id;
      const { status, page = 1, limit = 10 } = req.query;

      const reservations = await Reservation.findByUser(userId, {
        status,
        page: parseInt(page),
        limit: parseInt(limit)
      });

      res.json({
        success: true,
        count: reservations.length,
        data: reservations,
        page: parseInt(page),
        limit: parseInt(limit)
      });
    } catch (error) {
      console.error('Erreur lors de la récupération des réservations:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Obtenir les réservations pour un livre (admin/bibliothécaire)
  async getBookReservations(req, res) {
    try {
      const { bookId } = req.params;
      const { status = 'pending', page = 1, limit = 10 } = req.query;

      const reservations = await Reservation.findByBook(bookId, {
        status,
        page: parseInt(page),
        limit: parseInt(limit)
      });

      res.json({
        success: true,
        count: reservations.length,
        data: reservations,
        page: parseInt(page),
        limit: parseInt(limit)
      });
    } catch (error) {
      console.error(`Erreur lors de la récupération des réservations du livre ${req.params.bookId}:`, error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Vérifier et mettre à jour les réservations expirées (cron job)
  async checkExpiredReservations(req, res) {
    try {
      const expired = await Reservation.checkExpired();

      res.json({
        success: true,
        message: `${expired.length} réservation(s) expirée(s) mise(s) à jour`,
        data: expired
      });
    } catch (error) {
      console.error('Erreur lors de la vérification des réservations expirées:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
}

module.exports = new ReservationController();