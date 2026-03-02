const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const AuthMiddleware = require('../middleware/auth');

// Routes publiques
router.post('/register', authController.register);
router.post('/login', authController.login);

// Routes protégées
router.get('/verify', AuthMiddleware.authenticate, authController.verify);
router.get('/profile', AuthMiddleware.authenticate, authController.getProfile);
router.put('/profile', AuthMiddleware.authenticate, authController.updateProfile);
router.post('/logout', AuthMiddleware.authenticate, authController.logout);

// Routes admin seulement
router.get('/admin/users', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.authorize('admin'), 
  (req, res) => {
    // À implémenter plus tard
    res.json({ message: 'Liste des utilisateurs (admin seulement)' });
  }
);

module.exports = router;