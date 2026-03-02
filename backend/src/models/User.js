const db = require('../config/database');
const bcrypt = require('bcrypt');
const { validationResult } = require('express-validator');

class User {
  // Hacher un mot de passe
  static async hashPassword(password) {
    const saltRounds = 10;
    return await bcrypt.hash(password, saltRounds);
  }

  // Vérifier un mot de passe
  static async verifyPassword(password, hashedPassword) {
    return await bcrypt.compare(password, hashedPassword);
  }

  // Créer un numéro d'adhésion unique
  static generateMembershipNumber() {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `MEM${timestamp}${random}`;
  }

  // Valider les données d'inscription
  static validateRegistration(data) {
    const errors = [];
    
    if (!data.email || !data.email.includes('@')) {
      errors.push('Email invalide');
    }
    
    if (!data.password || data.password.length < 6) {
      errors.push('Le mot de passe doit contenir au moins 6 caractères');
    }
    
    if (!data.first_name || data.first_name.trim().length < 2) {
      errors.push('Le prénom est requis (min. 2 caractères)');
    }
    
    if (!data.last_name || data.last_name.trim().length < 2) {
      errors.push('Le nom est requis (min. 2 caractères)');
    }
    
    return errors;
  }

  // Trouver un utilisateur par email
  static async findByEmail(email) {
    try {
      const result = await db.query(
        'SELECT * FROM users WHERE email = $1',
        [email.toLowerCase()]
      );
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erreur lors de la recherche par email:', error);
      throw error;
    }
  }

  // Trouver un utilisateur par ID
  static async findById(id) {
    try {
      const result = await db.query(
        'SELECT id, membership_number, email, first_name, last_name, role, phone, address, date_of_birth, membership_start_date, membership_end_date, max_loans, is_active, created_at FROM users WHERE id = $1',
        [id]
      );
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erreur lors de la recherche par ID:', error);
      throw error;
    }
  }

  // Créer un nouvel utilisateur
  static async create(userData) {
    const errors = this.validateRegistration(userData);
    if (errors.length > 0) {
      throw new Error(errors.join(', '));
    }

    const {
      email,
      password,
      first_name,
      last_name,
      phone,
      address,
      date_of_birth,
      role = 'member'
    } = userData;

    try {
      // Vérifier si l'email existe déjà
      const existingUser = await this.findByEmail(email);
      if (existingUser) {
        throw new Error('Un utilisateur avec cet email existe déjà');
      }

      // Hacher le mot de passe
      const passwordHash = await this.hashPassword(password);
      
      // Générer un numéro d'adhésion unique
      const membership_number = this.generateMembershipNumber();
      
      // Date d'adhésion (aujourd'hui + 1 an)
      const membership_start_date = new Date();
      const membership_end_date = new Date();
      membership_end_date.setFullYear(membership_end_date.getFullYear() + 1);

      const result = await db.query(
        `INSERT INTO users (
          membership_number, email, password_hash, first_name, last_name,
          role, phone, address, date_of_birth,
          membership_start_date, membership_end_date, max_loans, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING id, membership_number, email, first_name, last_name, role, created_at`,
        [
          membership_number,
          email.toLowerCase(),
          passwordHash,
          first_name.trim(),
          last_name.trim(),
          role,
          phone || null,
          address || null,
          date_of_birth || null,
          membership_start_date,
          membership_end_date,
          5, // max_loans par défaut
          true // is_active
        ]
      );

      return result.rows[0];
    } catch (error) {
      console.error('Erreur lors de la création de l\'utilisateur:', error);
      throw error;
    }
  }

  // Mettre à jour un utilisateur
  static async update(id, updates) {
    try {
      const allowedFields = ['first_name', 'last_name', 'phone', 'address', 'date_of_birth'];
      const fields = [];
      const values = [];
      let paramCount = 1;

      Object.keys(updates).forEach(key => {
        if (allowedFields.includes(key) && updates[key] !== undefined) {
          fields.push(`${key} = $${paramCount}`);
          values.push(updates[key]);
          paramCount++;
        }
      });

      if (fields.length === 0) {
        throw new Error('Aucun champ valide à mettre à jour');
      }

      values.push(id);
      const query = `
        UPDATE users 
        SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP 
        WHERE id = $${paramCount}
        RETURNING id, membership_number, email, first_name, last_name, role, phone, address, date_of_birth, updated_at
      `;

      const result = await db.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Erreur lors de la mise à jour de l\'utilisateur:', error);
      throw error;
    }
  }

  // Désactiver un utilisateur
  static async deactivate(id) {
    try {
      const result = await db.query(
        'UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING id, is_active',
        [id]
      );
      return result.rows[0];
    } catch (error) {
      console.error('Erreur lors de la désactivation de l\'utilisateur:', error);
      throw error;
    }
  }

  // Obtenir les statistiques d'un utilisateur
  static async getUserStats(userId) {
    try {
      // Nombre de prêts actifs
      const activeLoansResult = await db.query(
        `SELECT COUNT(*) as count 
         FROM loans 
         WHERE user_id = $1 AND status IN ('active', 'overdue')`,
        [userId]
      );

      // Nombre de prêts totaux
      const totalLoansResult = await db.query(
        `SELECT COUNT(*) as count 
         FROM loans 
         WHERE user_id = $1`,
        [userId]
      );

      // Livres empruntés actuellement
      const currentBooksResult = await db.query(
        `SELECT b.title, l.due_date
         FROM loans l
         JOIN book_copies bc ON l.book_copy_id = bc.id
         JOIN books b ON bc.book_id = b.id
         WHERE l.user_id = $1 AND l.status IN ('active', 'overdue')
         ORDER BY l.due_date`,
        [userId]
      );

      return {
        active_loans: parseInt(activeLoansResult.rows[0].count),
        total_loans: parseInt(totalLoansResult.rows[0].count),
        current_books: currentBooksResult.rows
      };
    } catch (error) {
      console.error('Erreur lors de la récupération des statistiques:', error);
      throw error;
    }
  }
}

module.exports = User;