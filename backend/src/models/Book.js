const db = require('../config/database');
//const pool = require('../config/database');

class Book {
  // Trouver tous les livres avec pagination, filtres, etc.
  static async findAll(options = {}) {
    const query = `
      SELECT 
        b.id,
        b.title,
        b.isbn,
        b.publication_year,
        b.pages,
        p.name as publisher_name,
        
        -- Agrégation des auteurs en tableau JSON
        COALESCE(
          JSON_AGG(
            DISTINCT jsonb_build_object(
              'id', a.id,
              'first_name', a.first_name,
              'last_name', a.last_name,
              'full_name', a.first_name || ' ' || a.last_name
            )
          ) FILTER (WHERE a.id IS NOT NULL),
          '[]'
        ) as authors,
        
        -- Compte des exemplaires
        COUNT(DISTINCT bc.id) as total_copies,
        COUNT(DISTINCT CASE WHEN bc.status = 'available' THEN bc.id END) as available_copies

      FROM books b
      LEFT JOIN publishers p ON b.publisher_id = p.id
      LEFT JOIN book_authors ba ON b.id = ba.book_id
      LEFT JOIN authors a ON ba.author_id = a.id
      LEFT JOIN book_copies bc ON b.id = bc.book_id
      
      GROUP BY b.id, b.title, b.isbn, b.publication_year, b.pages, p.name
      ORDER BY b.id
      LIMIT $1 OFFSET $2
    `;

    //const result = await pool.query(query, [limit, offset]);
    const result = await db.query(query, [limit, offset]);
    return result.rows;

    /*const {
      page = 1,
      limit = 10,
      author,
      category,
      search,
      availableOnly = false
    } = options;

    let query = `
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
        b.publisher_id,
        b.created_at,
        p.name as publisher_name,
        COUNT(DISTINCT bc.id) as total_copies,
        COUNT(DISTINCT CASE WHEN bc.status = 'available' THEN bc.id END) as available_copies
      FROM books b
      LEFT JOIN publishers p ON b.publisher_id = p.id
      LEFT JOIN book_copies bc ON b.id = bc.book_id
    `;

    const conditions = [];
    const params = [];
    let paramCount = 1;

    // Filtres
    if (author) {
      conditions.push(`b.id IN (SELECT book_id FROM book_authors WHERE author_id = $${paramCount})`);
      params.push(author);
      paramCount++;
    }

    if (category) {
      conditions.push(`b.id IN (SELECT book_id FROM book_categories WHERE category_id = $${paramCount})`);
      params.push(category);
      paramCount++;
    }

    if (search) {
      conditions.push(`(b.title ILIKE $${paramCount} OR b.description ILIKE $${paramCount})`);
      params.push(`%${search}%`);
      paramCount++;
    }

    if (availableOnly) {
      conditions.push(`EXISTS (SELECT 1 FROM book_copies WHERE book_id = b.id AND status = 'available')`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    // Group by et ordre
    query += ` GROUP BY b.id, p.name ORDER BY b.title`;

    // Pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(limit, offset);

    try {
      const result = await db.query(query, params);
      return result.rows;
    } catch (error) {
      console.error('Erreur lors de la recherche des livres:', error);
      throw error;
    }*/
  }

  // Trouver un livre par son ID avec toutes ses relations
  static async findById(id) {
    try {
      // Récupérer le livre de base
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
        return null;
      }

      const book = bookResult.rows[0];

      // Récupérer les auteurs
      const authorsResult = await db.query(
        `SELECT 
          a.id,
          a.first_name,
          a.last_name,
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
          location,
          acquisition_date
         FROM book_copies
         WHERE book_id = $1
         ORDER BY status, condition`,
        [id]
      );

      return {
        ...book,
        authors: authorsResult.rows,
        categories: categoriesResult.rows,
        copies: copiesResult.rows
      };
    } catch (error) {
      console.error(`Erreur lors de la récupération du livre ${id}:`, error);
      throw error;
    }
  }

  // Créer un livre (avec gestion des auteurs et catégories)
  static async create(bookData) {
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
      category_ids = []
    } = bookData;

    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      // Insérer le livre
      const bookResult = await client.query(
        `INSERT INTO books (
          isbn, title, subtitle, publication_year, edition, 
          page_count, language, description, cover_image_url, publisher_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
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
        ]
      );

      const book = bookResult.rows[0];

      // Ajouter les auteurs
      for (const authorId of author_ids) {
        await client.query(
          'INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2)',
          [book.id, authorId]
        );
      }

      // Ajouter les catégories
      for (const categoryId of category_ids) {
        await client.query(
          'INSERT INTO book_categories (book_id, category_id) VALUES ($1, $2)',
          [book.id, categoryId]
        );
      }

      await client.query('COMMIT');

      return await this.findById(book.id); // Retourne le livre complet
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Erreur lors de la création du livre:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Mettre à jour un livre
  static async update(id, updates) {
    const allowedFields = [
      'isbn', 'title', 'subtitle', 'publication_year', 'edition',
      'page_count', 'language', 'description', 'cover_image_url', 'publisher_id'
    ];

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
      UPDATE books 
      SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $${paramCount}
      RETURNING *
    `;

    try {
      const result = await db.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error(`Erreur lors de la mise à jour du livre ${id}:`, error);
      throw error;
    }
  }

  // Supprimer un livre
  static async delete(id) {
    // Vérifier s'il y a des exemplaires
    const copiesResult = await db.query(
      'SELECT id FROM book_copies WHERE book_id = $1',
      [id]
    );

    if (copiesResult.rowCount > 0) {
      throw new Error('Impossible de supprimer le livre : il existe des exemplaires associés');
    }

    try {
      await db.query('DELETE FROM books WHERE id = $1', [id]);
      return true;
    } catch (error) {
      console.error(`Erreur lors de la suppression du livre ${id}:`, error);
      throw error;
    }
  }

  // Recherche avancée
  static async search(criteria) {
    // Implémentation de la recherche avancée
    // (à compléter selon les besoins)
    return await this.findAll(criteria);
  }

  // Statistiques des livres
  static async getStats() {
    try {
      const totalBooks = await db.query('SELECT COUNT(*) FROM books');
      const totalCopies = await db.query('SELECT COUNT(*) FROM book_copies');
      const availableCopies = await db.query(
        "SELECT COUNT(*) FROM book_copies WHERE status = 'available'"
      );

      return {
        total_books: parseInt(totalBooks.rows[0].count),
        total_copies: parseInt(totalCopies.rows[0].count),
        available_copies: parseInt(availableCopies.rows[0].count)
      };
    } catch (error) {
      console.error('Erreur lors de la récupération des statistiques:', error);
      throw error;
    }
  }
}

module.exports = Book;