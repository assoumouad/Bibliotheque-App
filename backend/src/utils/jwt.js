const jwt = require('jsonwebtoken');
require('dotenv').config();

class JWTService {
  // Générer un token d'accès
  static generateAccessToken(user) {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        membership_number: user.membership_number
      },
      process.env.JWT_SECRET || 'votre_secret_de_dev',
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        issuer: 'bibliotheque-api'
      }
    );
  }

  // Vérifier un token
  static verifyToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET || 'votre_secret_de_dev');
    } catch (error) {
      console.error('Erreur de vérification du token:', error.message);
      return null;
    }
  }

  // Décoder un token sans vérification (pour inspection)
  static decodeToken(token) {
    try {
      return jwt.decode(token);
    } catch (error) {
      return null;
    }
  }

  // Générer un token de rafraîchissement (optionnel pour plus tard)
  static generateRefreshToken(user) {
    return jwt.sign(
      {
        id: user.id,
        type: 'refresh'
      },
      process.env.JWT_REFRESH_SECRET || 'votre_refresh_secret_de_dev',
      {
        expiresIn: '30d',
        issuer: 'bibliotheque-api'
      }
    );
  }
}

module.exports = JWTService;