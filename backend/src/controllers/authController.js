const User = require('../models/User');
const JWTService = require('../utils/jwt');
const db = require('../config/database');

class AuthController {
  // Inscription d'un nouvel utilisateur
  async register(req, res) {
    try {
      console.log('📝 Tentative d\'inscription:', req.body.email);
      
      // Créer l'utilisateur
      const user = await User.create(req.body);
      
      // Générer le token JWT
      const token = JWTService.generateAccessToken(user);
      
      // Ne pas renvoyer le hash de mot de passe
      const userResponse = {
        id: user.id,
        membership_number: user.membership_number,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        created_at: user.created_at
      };
      
      res.status(201).json({
        success: true,
        message: 'Inscription réussie',
        data: {
          user: userResponse,
          token,
          token_type: 'Bearer',
          expires_in: process.env.JWT_EXPIRES_IN || '7d'
        }
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de l\'inscription:', error.message);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de l\'inscription';
      
      if (error.message.includes('existe déjà')) {
        statusCode = 409;
        errorMessage = error.message;
      } else if (error.message.includes('invalide') || error.message.includes('requis')) {
        statusCode = 400;
        errorMessage = error.message;
      }
      
      res.status(statusCode).json({
        success: false,
        error: errorMessage
      });
    }
  }

  // Connexion d'un utilisateur
  async login(req, res) {
    try {
      const { email, password } = req.body;
      
      console.log('🔐 Tentative de connexion:', email);
      
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          error: 'Email et mot de passe requis'
        });
      }
      
      // Trouver l'utilisateur par email
      const user = await User.findByEmail(email);
      
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Identifiants incorrects'
        });
      }
      
      // Vérifier si le compte est actif
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          error: 'Compte désactivé. Contactez l\'administrateur.'
        });
      }
      
      // Vérifier le mot de passe
      const isValidPassword = await User.verifyPassword(password, user.password_hash);
      
      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          error: 'Identifiants incorrects'
        });
      }
      
      // Préparer les données utilisateur pour le token
      const userData = {
        id: user.id,
        email: user.email,
        role: user.role,
        membership_number: user.membership_number
      };
      
      // Générer le token JWT
      const token = JWTService.generateAccessToken(userData);
      
      // Mettre à jour la dernière connexion
      await db.query(
        'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1',
        [user.id]
      );
      
      // Réponse sans informations sensibles
      const userResponse = {
        id: user.id,
        membership_number: user.membership_number,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        max_loans: user.max_loans,
        is_active: user.is_active
      };
      
      res.json({
        success: true,
        message: 'Connexion réussie',
        data: {
          user: userResponse,
          token,
          token_type: 'Bearer',
          expires_in: process.env.JWT_EXPIRES_IN || '7d'
        }
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de la connexion:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la connexion'
      });
    }
  }

  // Vérifier le token (endpoint protégé)
  async verify(req, res) {
    try {
      // L'utilisateur est attaché à la requête par le middleware d'authentification
      const user = await User.findById(req.user.id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'Utilisateur non trouvé'
        });
      }
      
      res.json({
        success: true,
        data: {
          user,
          authenticated: true,
          timestamp: new Date().toISOString()
        }
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de la vérification:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur de vérification'
      });
    }
  }

  // Déconnexion (côté client, mais on peut invalider côté serveur si besoin)
  async logout(req, res) {
    try {
      // Dans une implémentation plus avancée, on pourrait invalider le token
      // Pour l'instant, c'est au client de supprimer le token
      
      res.json({
        success: true,
        message: 'Déconnexion réussie',
        data: {
          logout_time: new Date().toISOString()
        }
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de la déconnexion:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la déconnexion'
      });
    }
  }

  // Obtenir le profil utilisateur
  async getProfile(req, res) {
    try {
      const user = await User.findById(req.user.id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'Utilisateur non trouvé'
        });
      }
      
      // Obtenir les statistiques de l'utilisateur
      const stats = await User.getUserStats(req.user.id);
      
      res.json({
        success: true,
        data: {
          user,
          stats
        }
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de la récupération du profil:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la récupération du profil'
      });
    }
  }

  // Mettre à jour le profil
  async updateProfile(req, res) {
    
    try {
      const updates = req.body;
      const userId = req.user.id;
      
      // Empêcher la modification de certains champs via cette route
      const forbiddenFields = ['role', 'email', 'password_hash', 'membership_number', 'is_active'];
      forbiddenFields.forEach(field => {
        if (updates[field] !== undefined) {
          delete updates[field];
        }
      });
      
      const updatedUser = await User.update(userId, updates);
      
      res.json({
        success: true,
        message: 'Profil mis à jour avec succès',
        data: updatedUser
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de la mise à jour du profil:', error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de la mise à jour du profil';
      
      if (error.message.includes('Aucun champ valide')) {
        statusCode = 400;
        errorMessage = error.message;
      }
      
      res.status(statusCode).json({
        success: false,
        error: errorMessage
      });
    }
  }
}

module.exports = new AuthController();