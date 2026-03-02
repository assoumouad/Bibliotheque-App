const Book = require('../models/Book');

class BookController {
  // GET /api/books - Liste tous les livres avec pagination et filtres
  async getAllBooks(req, res) {
    try {
      const {
        page = 1,
        limit = 10,
        author,
        category,
        search,
        available
      } = req.query;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        author,
        category,
        search,
        availableOnly: available === 'true'
      };

      const books = await Book.findAll(options);

      res.json({
        success: true,
        count: books.length,
        data: books,
        page: options.page,
        limit: options.limit
      });
    } catch (error) {
      console.error('Erreur lors de la récupération des livres:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur lors de la récupération des livres',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // GET /api/books/:id - Détails d'un livre
  async getBookById(req, res) {
    try {
      const { id } = req.params;
      const book = await Book.findById(id);

      if (!book) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé'
        });
      }

      res.json({
        success: true,
        data: book
      });
    } catch (error) {
      console.error(`Erreur lors de la récupération du livre ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // POST /api/books - Créer un livre
  async createBook(req, res) {
    try {
      const book = await Book.create(req.body);

      res.status(201).json({
        success: true,
        message: 'Livre créé avec succès',
        data: book
      });
    } catch (error) {
      console.error('Erreur lors de la création du livre:', error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de la création du livre';

      if (error.message.includes('violates unique constraint')) {
        statusCode = 409;
        errorMessage = 'Un livre avec cet ISBN existe déjà';
      } else if (error.message.includes('violates foreign key constraint')) {
        statusCode = 400;
        errorMessage = 'Données invalides (auteur, éditeur ou catégorie inexistant)';
      }

      res.status(statusCode).json({
        success: false,
        error: errorMessage,
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // PUT /api/books/:id - Mettre à jour un livre
  async updateBook(req, res) {
    try {
      const { id } = req.params;
      
      // Vérifier si le livre existe
      const existingBook = await Book.findById(id);
      if (!existingBook) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé'
        });
      }

      const updatedBook = await Book.update(id, req.body);

      res.json({
        success: true,
        message: 'Livre mis à jour avec succès',
        data: updatedBook
      });
    } catch (error) {
      console.error(`Erreur lors de la mise à jour du livre ${req.params.id}:`, error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de la mise à jour du livre';

      if (error.message === 'Aucun champ valide à mettre à jour') {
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

  // DELETE /api/books/:id - Supprimer un livre
  async deleteBook(req, res) {
    try {
      const { id } = req.params;
      
      // Vérifier si le livre existe
      const existingBook = await Book.findById(id);
      if (!existingBook) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé'
        });
      }

      await Book.delete(id);

      res.json({
        success: true,
        message: 'Livre supprimé avec succès'
      });
    } catch (error) {
      console.error(`Erreur lors de la suppression du livre ${req.params.id}:`, error);
      
      let statusCode = 500;
      let errorMessage = 'Erreur lors de la suppression du livre';

      if (error.message.includes('existe des exemplaires associés')) {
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

  // GET /api/books/:id/statistics - Statistiques d'un livre
  async getBookStatistics(req, res) {
    try {
      // Cette méthode pourrait être ajoutée au modèle Book si besoin
      // Pour l'instant, retournons des statistiques basiques
      const { id } = req.params;
      
      const book = await Book.findById(id);
      
      if (!book) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé'
        });
      }

      // Exemple : nombre total d'exemplaires, disponibles, etc.
      const statistics = {
        total_copies: book.copies ? book.copies.length : 0,
        available_copies: book.copies ? book.copies.filter(c => c.status === 'available').length : 0,
        borrowed_copies: book.copies ? book.copies.filter(c => c.status === 'borrowed').length : 0,
        reservation_count: 0 // À implémenter avec le système de réservation
      };

      res.json({
        success: true,
        data: statistics
      });
    } catch (error) {
      console.error(`Erreur lors de la récupération des statistiques du livre ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
}

module.exports = new BookController();
/*
const db = require('../config/database');

class BookController {
  // GET /api/books - Liste tous les livres
  async getAllBooks(req, res) {
    try {
      console.log('📖 Récupération de tous les livres...');
      
      const result = await db.query(`
        SELECT 
          b.id,
          b.isbn,
          b.title,
          b.subtitle,
          b.publication_year,
          b.edition,
          b.page_count,
          b.language,
          b.description,
          b.cover_image_url,
          b.created_at,
          p.name as publisher_name,
          COUNT(DISTINCT bc.id) as total_copies,
          COUNT(DISTINCT CASE WHEN bc.status = 'available' THEN bc.id END) as available_copies
        FROM books b
        LEFT JOIN publishers p ON b.publisher_id = p.id
        LEFT JOIN book_copies bc ON b.id = bc.book_id
        GROUP BY b.id, p.name
        ORDER BY b.title
      `);
      
      res.json({
        success: true,
        count: result.rowCount,
        data: result.rows
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des livres:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur lors de la récupération des livres',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // GET /api/books/:id - Détails d'un livre
  async getBookById(req, res) {
    try {
      const { id } = req.params;
      console.log(`📖 Récupération du livre ID: ${id}...`);
      
      // Récupérer les informations du livre
      const bookResult = await db.query(
        `SELECT 
          b.*,
          p.name as publisher_name,
          p.country as publisher_country
        FROM books b
        LEFT JOIN publishers p ON b.publisher_id = p.id
        WHERE b.id = $1`,
        [id]
      );
      
      if (bookResult.rowCount === 0) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé'
        });
      }
      
      const book = bookResult.rows[0];
      
      // Récupérer les auteurs
      const authorsResult = await db.query(
        `SELECT 
          a.id,
          CONCAT(a.first_name, ' ', a.last_name) as full_name,
          a.nationality
        FROM authors a
        INNER JOIN book_authors ba ON a.id = ba.author_id
        WHERE ba.book_id = $1`,
        [id]
      );
      
      // Récupérer les catégories
      const categoriesResult = await db.query(
        `SELECT 
          c.id,
          c.name
        FROM categories c
        INNER JOIN book_categories bc ON c.id = bc.category_id
        WHERE bc.book_id = $1`,
        [id]
      );
      
      // Récupérer les exemplaires
      const copiesResult = await db.query(
        `SELECT 
          id,
          barcode,
          status,
          condition,
          location
        FROM book_copies
        WHERE book_id = $1
        ORDER BY status`,
        [id]
      );
      
      res.json({
        success: true,
        data: {
          ...book,
          authors: authorsResult.rows,
          categories: categoriesResult.rows,
          copies: copiesResult.rows
        }
      });
      
    } catch (error) {
      console.error(`❌ Erreur lors de la récupération du livre ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // POST /api/books - Créer un livre
  async createBook(req, res) {
    try {
      console.log('📝 Création d\'un nouveau livre...');
      console.log('Données reçues:', req.body);
      
      const {
        isbn,
        title,
        subtitle,
        publication_year,
        edition,
        page_count,
        language,
        description,
        cover_image_url,
        publisher_id
      } = req.body;
      
      // Validation basique
      if (!title) {
        return res.status(400).json({
          success: false,
          error: 'Le titre est obligatoire'
        });
      }
      
      const result = await db.query(
        `INSERT INTO books (
          isbn, title, subtitle, publication_year, edition, 
          page_count, language, description, cover_image_url, publisher_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          isbn || null,
          title,
          subtitle || null,
          publication_year || null,
          edition || null,
          page_count || null,
          language || 'Français',
          description || null,
          cover_image_url || null,
          publisher_id || null
        ]
      );
      
      res.status(201).json({
        success: true,
        message: 'Livre créé avec succès',
        data: result.rows[0]
      });
      
    } catch (error) {
      console.error('❌ Erreur lors de la création du livre:', error);
      
      // Gestion des erreurs spécifiques
      if (error.code === '23505') { // Violation de contrainte unique
        return res.status(409).json({
          success: false,
          error: 'Un livre avec cet ISBN existe déjà'
        });
      }
      
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la création du livre',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // PUT /api/books/:id - Mettre à jour un livre
  async updateBook(req, res) {
    try {
      const { id } = req.params;
      console.log(`✏️ Mise à jour du livre ID: ${id}...`);
      console.log('Nouvelles données:', req.body);
      
      // Vérifier si le livre existe
      const checkResult = await db.query('SELECT id FROM books WHERE id = $1', [id]);
      if (checkResult.rowCount === 0) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé'
        });
      }
      
      // Récupérer les champs à mettre à jour
      const updates = req.body;
      const fields = [];
      const values = [];
      let paramCount = 1;
      
      // Construction dynamique de la requête
      Object.keys(updates).forEach(key => {
        if (key !== 'id' && updates[key] !== undefined) {
          fields.push(`${key} = $${paramCount}`);
          values.push(updates[key]);
          paramCount++;
        }
      });
      
      if (fields.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Aucune donnée à mettre à jour'
        });
      }
      
      values.push(id);
      const query = `UPDATE books SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`;
      
      const result = await db.query(query, values);
      
      res.json({
        success: true,
        message: 'Livre mis à jour avec succès',
        data: result.rows[0]
      });
      
    } catch (error) {
      console.error(`❌ Erreur lors de la mise à jour du livre ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la mise à jour du livre',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // DELETE /api/books/:id - Supprimer un livre
  async deleteBook(req, res) {
    try {
      const { id } = req.params;
      console.log(`🗑️ Suppression du livre ID: ${id}...`);
      
      // Vérifier si le livre existe
      const checkResult = await db.query('SELECT id FROM books WHERE id = $1', [id]);
      if (checkResult.rowCount === 0) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé'
        });
      }
      
      // Vérifier s'il y a des exemplaires associés
      const copiesResult = await db.query('SELECT id FROM book_copies WHERE book_id = $1', [id]);
      if (copiesResult.rowCount > 0) {
        return res.status(400).json({
          success: false,
          error: 'Impossible de supprimer le livre : il existe des exemplaires associés'
        });
      }
      
      // Supprimer le livre
      await db.query('DELETE FROM books WHERE id = $1', [id]);
      
      res.json({
        success: true,
        message: 'Livre supprimé avec succès'
      });
      
    } catch (error) {
      console.error(`❌ Erreur lors de la suppression du livre ${req.params.id}:`, error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la suppression du livre',
        message: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
}

module.exports = new BookController();
*/
/*
const db = require('../config/database');

class BookController {
  // GET /api/books - Liste tous les livres
  async getAllBooks(req, res) {
    try {
      const result = await db.query(`
        SELECT 
          b.*,
          STRING_AGG(DISTINCT CONCAT(a.first_name, ' ', a.last_name), ', ') as authors,
          STRING_AGG(DISTINCT c.name, ', ') as categories,
          COUNT(DISTINCT bc.id) as total_copies,
          COUNT(DISTINCT CASE WHEN bc.status = 'available' THEN bc.id END) as available_copies
        FROM books b
        LEFT JOIN book_authors ba ON b.id = ba.book_id
        LEFT JOIN authors a ON ba.author_id = a.id
        LEFT JOIN book_categories bcats ON b.id = bcats.book_id
        LEFT JOIN categories c ON bcats.category_id = c.id
        LEFT JOIN book_copies bc ON b.id = bc.book_id
        GROUP BY b.id
        ORDER BY b.title
      `);
      
      res.json({
        success: true,
        count: result.rowCount,
        data: result.rows,
      });
    } catch (error) {
      console.error('Erreur lors de la récupération des livres:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur lors de la récupération des livres',
      });
    }
  }

  // GET /api/books/:id - Détails d'un livre
  async getBookById(req, res) {
    try {
      const { id } = req.params;
      
      const result = await db.query(
        `SELECT 
          b.*,
          ARRAY_AGG(DISTINCT json_build_object('id', a.id, 'name', CONCAT(a.first_name, ' ', a.last_name))) as authors,
          ARRAY_AGG(DISTINCT json_build_object('id', c.id, 'name', c.name)) as categories,
          p.name as publisher_name
        FROM books b
        LEFT JOIN book_authors ba ON b.id = ba.book_id
        LEFT JOIN authors a ON ba.author_id = a.id
        LEFT JOIN book_categories bc ON b.id = bc.book_id
        LEFT JOIN categories c ON bc.category_id = c.id
        LEFT JOIN publishers p ON b.publisher_id = p.id
        WHERE b.id = $1
        GROUP BY b.id, p.name`,
        [id]
      );
      
      if (result.rowCount === 0) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé',
        });
      }
      
      res.json({
        success: true,
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Erreur lors de la récupération du livre:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur serveur',
      });
    }
  }

  // POST /api/books - Créer un livre
  async createBook(req, res) {
    try {
      const {
        isbn,
        title,
        subtitle,
        publication_year,
        edition,
        page_count,
        language,
        description,
        cover_image_url,
        publisher_id,
        author_ids = [],
        category_ids = [],
      } = req.body;

      // Validation basique
      if (!title) {
        return res.status(400).json({
          success: false,
          error: 'Le titre est obligatoire',
        });
      }

      // Démarrer une transaction
      await db.query('BEGIN');

      // 1. Insérer le livre
      const bookResult = await db.query(
        `INSERT INTO books (
          isbn, title, subtitle, publication_year, edition, 
          page_count, language, description, cover_image_url, publisher_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          isbn, title, subtitle, publication_year, edition,
          page_count, language, description, cover_image_url, publisher_id
        ]
      );

      const book = bookResult.rows[0];

      // 2. Ajouter les auteurs (si fournis)
      if (author_ids.length > 0) {
        for (const authorId of author_ids) {
          await db.query(
            'INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2)',
            [book.id, authorId]
          );
        }
      }

      // 3. Ajouter les catégories (si fournies)
      if (category_ids.length > 0) {
        for (const categoryId of category_ids) {
          await db.query(
            'INSERT INTO book_categories (book_id, category_id) VALUES ($1, $2)',
            [book.id, categoryId]
          );
        }
      }

      await db.query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Livre créé avec succès',
        data: book,
      });
    } catch (error) {
      await db.query('ROLLBACK');
      console.error('Erreur lors de la création du livre:', error);
      
      // Gestion des erreurs de contrainte unique (ISBN)
      if (error.code === '23505') {
        return res.status(409).json({
          success: false,
          error: 'Un livre avec cet ISBN existe déjà',
        });
      }
      
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la création du livre',
      });
    }
  }

  // PUT /api/books/:id - Mettre à jour un livre
  async updateBook(req, res) {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      // Vérifier si le livre existe
      const checkResult = await db.query('SELECT id FROM books WHERE id = $1', [id]);
      if (checkResult.rowCount === 0) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé',
        });
      }

      // Construction dynamique de la requête UPDATE
      const fields = [];
      const values = [];
      let paramCount = 1;

      Object.keys(updates).forEach((key) => {
        if (key !== 'id' && updates[key] !== undefined) {
          fields.push(`${key} = $${paramCount}`);
          values.push(updates[key]);
          paramCount++;
        }
      });

      if (fields.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Aucune donnée à mettre à jour',
        });
      }

      values.push(id);
      const query = `UPDATE books SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`;

      const result = await db.query(query, values);

      res.json({
        success: true,
        message: 'Livre mis à jour avec succès',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Erreur lors de la mise à jour du livre:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la mise à jour du livre',
      });
    }
  }

  // DELETE /api/books/:id - Supprimer un livre
  async deleteBook(req, res) {
    try {
      const { id } = req.params;

      // Vérifier si le livre existe
      const checkResult = await db.query('SELECT id FROM books WHERE id = $1', [id]);
      if (checkResult.rowCount === 0) {
        return res.status(404).json({
          success: false,
          error: 'Livre non trouvé',
        });
      }

      // Vérifier s'il y a des exemplaires associés
      const copiesResult = await db.query('SELECT id FROM book_copies WHERE book_id = $1', [id]);
      if (copiesResult.rowCount > 0) {
        return res.status(400).json({
          success: false,
          error: 'Impossible de supprimer le livre : il existe des exemplaires associés',
        });
      }

      // Supprimer le livre (CASCADE supprimera les relations dans book_authors et book_categories)
      await db.query('DELETE FROM books WHERE id = $1', [id]);

      res.json({
        success: true,
        message: 'Livre supprimé avec succès',
      });
    } catch (error) {
      console.error('Erreur lors de la suppression du livre:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la suppression du livre',
      });
    }
  }
}

module.exports = new BookController();
*/