const express = require('express');
const router = express.Router();
const loanController = require('../controllers/loanController');
const AuthMiddleware = require('../middleware/auth');

// Routes protégées pour les prêts
router.post('/', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('member', 'librarian', 'admin'),
  loanController.createLoan
);

router.put('/:id/return', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('librarian', 'admin'),
  loanController.returnLoan
);

router.put('/:id/renew', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('member', 'librarian', 'admin'),
  loanController.renewLoan
);

router.get('/my-loans', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('member', 'librarian', 'admin'),
  loanController.getUserLoans
);

router.get('/overdue', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('librarian', 'admin'),
  loanController.getOverdueLoans
);

router.get('/stats', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('librarian', 'admin'),
  loanController.getLoanStats
);

module.exports = router;