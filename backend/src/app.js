const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
// Import des routes
const authRoutes = require('./routes/authRoutes');
const bookRoutes = require('./routes/bookRoutes');
const loanRoutes = require('./routes/loanRoutes');
const reservationRoutes = require('./routes/reservationRoutes');

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes API
//app.use('/api/auth', authRoutes);
//app.use('/api/books', bookRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/reservations', reservationRoutes);

// Logging des requêtes (amélioré)
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  const method = req.method;
  const url = req.url;
  const ip = req.ip || req.connection.remoteAddress;
  
  console.log(`[${timestamp}] ${method} ${url} - IP: ${ip}`);
  
  // Mesurer le temps de réponse
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${timestamp}] ${method} ${url} - ${res.statusCode} - ${duration}ms`);
  });
  
  next();
});

// Route de santé
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'API Bibliothèque avec authentification',
    timestamp: new Date().toISOString(),
    version: '1.1.0',
    features: ['CRUD Livres', 'Authentification JWT', 'Rôles utilisateurs']
  });
});

// Route racine
app.get('/', (req, res) => {
  res.json({
    message: '📚 API de Gestion de Bibliothèque',
    description: 'Système de gestion des prêts de livres avec authentification',
    endpoints: {
      public: {
        health: '/api/health',
        books_list: '/api/books',
        book_detail: '/api/books/:id',
        auth_register: '/api/auth/register',
        auth_login: '/api/auth/login'
      },
      protected: {
        auth_profile: '/api/auth/profile',
        create_book: '/api/books (POST)',
        update_book: '/api/books/:id (PUT)',
        delete_book: '/api/books/:id (DELETE)'
      }
    },
    documentation: 'Utilisez un token JWT dans l\'en-tête Authorization: Bearer <token>'
  });
});

// Route 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route non trouvée',
    path: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString()
  });
});

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('🔥 Erreur serveur:', err.stack);
  
  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === 'development' ? err.message : 'Erreur interne du serveur';
  
  res.status(statusCode).json({
    success: false,
    error: message,
    timestamp: new Date().toISOString(),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});


// Configuration
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log('='.repeat(60));
  console.log('🚀  SERVEUR BACKEND AVEC AUTHENTIFICATION DÉMARRÉ');
  console.log('='.repeat(60));
  console.log(`📍  URL: http://localhost:${PORT}`);
  console.log(`📁  Environnement: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔐  Authentification: JWT activée`);
  console.log(`🗄️  Base de données: ${process.env.DB_NAME || 'bibliotheque_dev'}`);
  console.log(`🕐  ${new Date().toLocaleString()}`);
  console.log('='.repeat(60));
  console.log('✅  Prêt à recevoir des requêtes');
  console.log('='.repeat(60));
});

module.exports = app;
/*
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging des requêtes (optionnel mais utile)
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

// Route de santé
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'API Bibliothèque fonctionnelle',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  });
});

// Route racine
app.get('/', (req, res) => {
  res.json({
    message: '📚 API de Gestion de Bibliothèque',
    description: 'Système de gestion des prêts de livres',
    endpoints: {
      health: '/api/health',
      books: '/api/books',
      books_id: '/api/books/:id'
    },
    documentation: 'À venir: /api-docs'
  });
});

// Import des routes des livres
const bookRoutes = require('./routes/bookRoutes');
app.use('/api/books', bookRoutes);

// Route 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route non trouvée',
    path: req.originalUrl,
    method: req.method,
    availableEndpoints: ['/', '/api/health', '/api/books']
  });
});

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('🔥 Erreur serveur:', err.stack);
  res.status(500).json({
    success: false,
    error: 'Erreur interne du serveur',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Contactez l\'administrateur',
    timestamp: new Date().toISOString()
  });
});

// Configuration
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log('🚀  SERVEUR BACKEND DÉMARRÉ');
  console.log('='.repeat(50));
  console.log(`📍  URL: http://localhost:${PORT}`);
  console.log(`📁  Environnement: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🗄️  Base de données: ${process.env.DB_NAME || 'bibliotheque'}`);
  console.log(`🕐  ${new Date().toLocaleString()}`);
  console.log('='.repeat(50));
  console.log('✅  Prêt à recevoir des requêtes');
  console.log('='.repeat(50));
});

module.exports = app;
*/
/*
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route de santé
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'API Bibliothèque fonctionnelle',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Route racine
app.get('/', (req, res) => {
  res.json({
    message: 'Bienvenue sur l\'API de gestion de bibliothèque',
    endpoints: {
      health: '/api/health',
      docs: '/api-docs (à venir)'
    }
  });
});

// =======================
// FUTURES ROUTES ICI
// =======================

// Route 404 - CORRIGÉE
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route non trouvée',
    path: req.originalUrl,
    method: req.method,
    availableEndpoints: ['/', '/api/health']
  });
});

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('🔥 Erreur serveur:', err.stack);
  res.status(500).json({
    success: false,
    error: 'Erreur interne du serveur',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Contactez l\'administrateur'
  });
});

// Configuration
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log('🚀  SERVEUR BACKEND DÉMARRÉ');
  console.log('='.repeat(50));
  console.log(`📍  URL: http://localhost:${PORT}`);
  console.log(`📁  Environnement: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🗄️  Base de données: ${process.env.DB_NAME || 'Non configurée'}`);
  console.log(`🕐  ${new Date().toLocaleString()}`);
  console.log('='.repeat(50));
  console.log('✅  Prêt à recevoir des requêtes');
  console.log('='.repeat(50));
});
*/
/*
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route de santé
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'API Bibliothèque en fonctionnement',
    timestamp: new Date().toISOString(),
    database: 'PostgreSQL',
  });
});

// Import des routes (à créer)
const bookRoutes = require('./routes/bookRoutes');
app.use('/api/books', bookRoutes);

// Route 404
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Route non trouvée',
    path: req.originalUrl,
    method: req.method
  });
});

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('🔥 Erreur:', err.stack);
  res.status(500).json({
    error: 'Erreur interne du serveur',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// Port
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Serveur backend démarré sur http://localhost:${PORT}`);
  console.log(`📊 Base de données: ${process.env.DB_NAME}`);
  console.log(`⚙️  Mode: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
*/
/*
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route de test simple
app.get('/api/health', async (req, res) => {
  // Test de connexion à la base de données
  try {
    const { Pool } = require('pg');
    const pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    client.release();
    res.json({
      status: 'OK',
      message: 'API et base de données fonctionnent',
      timestamp: new Date().toISOString(),
      database: result.rows[0].now,
    });
  } catch (error) {
    console.error('Erreur de connexion à la base de données:', error.message);
    res.status(500).json({
      status: 'ERROR',
      message: 'Erreur de connexion à la base de données',
      error: error.message,
    });
  }
});

// Port
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Serveur backend démarré sur http://localhost:${PORT}`);
});

module.exports = app;
*/