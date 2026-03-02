/*
const express = require('express');
const router = express.Router();
const bookController = require('../controllers/bookController');

// Routes CRUD pour les livres
router.get('/', bookController.getAllBooks);           // Liste tous les livres
router.get('/:id', bookController.getBookById);       // Détails d'un livre
router.post('/', bookController.createBook);          // Créer un livre
router.put('/:id', bookController.updateBook);        // Modifier un livre
router.delete('/:id', bookController.deleteBook);     // Supprimer un livre

module.exports = router;
*/
const express = require('express');
const router = express.Router();
const bookController = require('../controllers/bookController');
const AuthMiddleware = require('../middleware/auth');

// Routes publiques (accessibles sans authentification)
router.get('/', bookController.getAllBooks);           // GET /api/books
router.get('/:id', bookController.getBookById);       // GET /api/books/:id

// Routes protégées (nécessitent une authentification)
router.post('/', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('admin', 'librarian'), 
  bookController.createBook
);

router.put('/:id', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('admin', 'librarian'), 
  bookController.updateBook
);

router.delete('/:id', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('admin'), 
  bookController.deleteBook
);

// Routes spécifiques pour les membres
router.get('/:id/copies', 
  AuthMiddleware.authenticate, 
  (req, res) => {
    // À implémenter : liste des exemplaires disponibles pour un livre
    res.json({ message: 'Liste des exemplaires disponibles' });
  }
);

module.exports = router;