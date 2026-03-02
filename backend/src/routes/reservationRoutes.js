const express = require('express');
const router = express.Router();
const reservationController = require('../controllers/reservationController');
const AuthMiddleware = require('../middleware/auth');

// Routes protégées pour les réservations
router.post('/', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('member', 'librarian', 'admin'),
  reservationController.createReservation
);

router.delete('/:id', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('member', 'librarian', 'admin'),
  reservationController.cancelReservation
);

router.put('/:id/fulfill', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('librarian', 'admin'),
  reservationController.fulfillReservation
);

router.get('/my-reservations', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('member', 'librarian', 'admin'),
  reservationController.getUserReservations
);

router.get('/book/:bookId', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('librarian', 'admin'),
  reservationController.getBookReservations
);

router.post('/check-expired', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('admin'),
  reservationController.checkExpiredReservations
);

module.exports = router;