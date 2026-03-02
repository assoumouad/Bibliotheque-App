const { Pool } = require('pg');
require('dotenv').config();

// Configuration de la connexion
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5433,
  database: process.env.DB_NAME || 'bibliotheque',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'DdAbes@@0610',
  max: 20, // Nombre maximum de clients dans le pool
  idleTimeoutMillis: 30000, // Fermer les clients inactifs après 30s
  connectionTimeoutMillis: 2000, // Timeout de connexion de 2s
});

// Événement de connexion réussie
pool.on('connect', () => {
  console.log('🔗 Connexion PostgreSQL établie');
});

// Gestion des erreurs
pool.on('error', (err) => {
  console.error('💥 Erreur PostgreSQL inattendue:', err);
});

// Test de connexion au démarrage
const testConnection = async () => {
  try {
    const client = await pool.connect();
    console.log('✅ PostgreSQL: Connecté avec succès');
    
    // Vérification des tables
    const result = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    
    console.log(`📊 Tables disponibles: ${result.rowCount}`);
    result.rows.forEach(row => {
      console.log(`   - ${row.table_name}`);
    });
    
    client.release();
  } catch (error) {
    console.error('❌ Erreur de connexion PostgreSQL:', error.message);
    console.log('💡 Vérifiez:');
    console.log('   1. PostgreSQL est-il démarré?');
    console.log('   2. Les informations dans .env sont-elles correctes?');
    console.log('   3. La base de données existe-t-elle?');
  }
};

// Exécuter le test de connexion
testConnection();

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};

/*
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || 'DdAbes@@0610',
  max: 20, // nombre max de clients dans le pool
  idleTimeoutMillis: 30000, // délai avant déconnexion
  connectionTimeoutMillis: 2000, // timeout de connexion
});

// Test de connexion au démarrage
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Erreur de connexion à PostgreSQL:', err.message);
  } else {
    console.log('✅ Connecté à PostgreSQL avec succès!');
    release();
  }
});

// Gestion propre des erreurs de connexion
pool.on('error', (err) => {
  console.error('💥 Erreur inattendue sur client PostgreSQL:', err);
  process.exit(-1);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
*/