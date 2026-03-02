const JWTService = require('../utils/jwt');
const User = require('../models/User');

class AuthMiddleware {
  // Middleware pour vérifier l'authentification
  static async authenticate(req, res, next) {
    try {
      // Récupérer le token depuis l'en-tête Authorization
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: 'Accès non autorisé. Token manquant.'
        });
      }
      
      const token = authHeader.split(' ')[1];
      
      // Vérifier le token
      const decoded = JWTService.verifyToken(token);
      
      if (!decoded) {
        return res.status(401).json({
          success: false,
          error: 'Token invalide ou expiré'
        });
      }
      
      // Vérifier que l'utilisateur existe toujours et est actif
      const user = await User.findById(decoded.id);
      
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Utilisateur non trouvé'
        });
      }
      
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          error: 'Compte désactivé'
        });
      }
      
      // Attacher l'utilisateur à la requête
      req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        membership_number: user.membership_number
      };
      
      next();
      
    } catch (error) {
      console.error('❌ Erreur d\'authentification:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur d\'authentification'
      });
    }
  }

  // Middleware pour vérifier les rôles
  static authorize(...allowedRoles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Non authentifié'
        });
      }
      
      if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          error: 'Accès interdit. Rôle insuffisant.'
        });
      }
      
      next();
    };
  }

  // Middleware pour vérifier la propriété (l'utilisateur ne peut modifier que son propre profil)
  static checkOwnership(paramName = 'id') {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Non authentifié'
        });
      }
      
      // Si c'est un admin, il a accès à tout
      if (req.user.role === 'admin') {
        return next();
      }
      
      // Sinon, vérifier que l'utilisateur modifie son propre profil
      const resourceId = req.params[paramName];
      
      if (parseInt(resourceId) !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'Vous ne pouvez modifier que votre propre profil'
        });
      }
      
      next();
    };
  }
}

module.exports = AuthMiddleware;