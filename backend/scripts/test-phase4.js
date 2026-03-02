
// backend/scripts/test-phase4-fixed.js
const axios = require('axios');
const { Pool } = require('pg');  // Pour la connexion directe à PostgreSQL
require('dotenv').config();

const API_URL = 'http://localhost:5000/api';

// Configuration PostgreSQL (la même que votre backend)
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'bibliotheque_dev',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

console.log('🧪 ===== TESTS PHASE 4 - Version corrigée =====\n');

let adminToken = null;
let memberToken = null;
let memberUserId = null;
let bookId = null;

async function createAdminUser() {
  console.log('1. 👑 Création administrateur de test...');
  
  const timestamp = Date.now();
  const testAdminEmail = `admin.test.${timestamp}@bibliotheque.fr`;
  
  try {
    // 1. Créer un utilisateur normal via l'API
    const registerRes = await axios.post(`${API_URL}/auth/register`, {
      email: testAdminEmail,
      password: 'password123',
      first_name: 'Admin',
      last_name: 'Test'
    });
    
    const tempToken = registerRes.data.data.token;
    const tempUserId = registerRes.data.data.user.id;
    
    console.log(`   ✅ Utilisateur créé (ID: ${tempUserId})`);
    
    // 2. Promouvoir en admin via PostgreSQL direct
    console.log('   🔄 Promotion en administrateur...');
    await pool.query(
      "UPDATE users SET role = 'admin' WHERE id = $1",
      [tempUserId]
    );
    
    // 3. Se reconnecter pour obtenir un token avec le bon rôle
    console.log('   🔐 Reconnexion avec nouveau rôle...');
    const loginRes = await axios.post(`${API_URL}/auth/login`, {
      email: testAdminEmail,
      password: 'password123'
    });
    
    adminToken = loginRes.data.data.token;
    console.log('   ✅ Admin de test prêt\n');
    
  } catch (error) {
    console.error('   ❌ Erreur création admin:', error.response?.data?.error || error.message);
    throw error;
  }
}

async function createMemberUser() {
  console.log('2. 👤 Création membre de test...');
  
  try {
    const registerRes = await axios.post(`${API_URL}/auth/register`, {
      email: `membre.test.${Date.now()}@example.com`,
      password: 'password123',
      first_name: 'Membre',
      last_name: 'Test'
    });
    
    memberToken = registerRes.data.data.token;
    memberUserId = registerRes.data.data.user.id;
    console.log(`   ✅ Membre créé (ID: ${memberUserId})\n`);
    
  } catch (error) {
    console.error('   ❌ Erreur création membre:', error.response?.data?.error || error.message);
    throw error;
  }
}

async function testBasicCRUD() {
  console.log('3. 📚 Test CRUD basique avec authentification...');
  
  try {
    // A. Créer un livre (nécessite admin/librarian)
    console.log('   a) Création d\'un livre...');
    const timestamp = Date.now();
    // Générer un ISBN court (max 20 caractères)
    const shortIsbn = 'test-' + (timestamp % 1000000); // 6 chiffres max

    const createBookRes = await axios.post(`${API_URL}/books`, {
      //isbn: `978-test-${Date.now()}`,
      isbn: shortIsbn,
      title: 'Livre de Test Phase 4',
      publication_year: 2024,
      language: 'Français',
      description: 'Livre créé pour tester le système de prêts'
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    bookId = createBookRes.data.data.id;
    console.log(`      ✅ Livre créé (ID: ${bookId})`);
    
    // B. Lire tous les livres (public)
    console.log('   b) Liste des livres...');
    const allBooksRes = await axios.get(`${API_URL}/books`);
    console.log(`      ✅ ${allBooksRes.data.count} livre(s) trouvé(s)`);
    
    // C. Lire un livre spécifique (public)
    console.log('   c) Détail du livre...');
    const bookDetailRes = await axios.get(`${API_URL}/books/${bookId}`);
    console.log(`      ✅ Titre: "${bookDetailRes.data.data.title}"`);
    
    // D. Mettre à jour le livre (nécessite admin/librarian)
    console.log('   d) Mise à jour du livre...');
    const updateBookRes = await axios.put(`${API_URL}/books/${bookId}`, {
      description: 'Description mise à jour pour les tests'
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    console.log(`      ✅ Livre mis à jour: "${updateBookRes.data.data.title}"`);
    
    return true;
    
  } catch (error) {
    console.error('   ❌ Erreur CRUD:', error.response?.data?.error || error.message);
    
    // Si c'est une erreur 403, c'est probablement un problème de rôle
    if (error.response?.status === 403) {
      console.log('   💡 Conseil: Vérifiez que votre utilisateur a bien le rôle "admin" ou "librarian"');
    }
    
    return false;
  }
}

async function testPublicEndpoints() {
  console.log('4. 🌐 Test des endpoints publics...');
  
  try {
    // Test de la route santé
    const healthRes = await axios.get(`${API_URL}/health`);
    console.log(`   ✅ API Santé: ${healthRes.data.message}`);
    
    // Test de la racine
    const rootRes = await axios.get(`${API_URL}/`);
    console.log(`   ✅ Racine: ${rootRes.data.message}`);
    
    return true;
  } catch (error) {
    console.error('   ❌ Erreur endpoints publics:', error.message);
    return false;
  }
}

async function cleanup() {
  console.log('\n5. 🧹 Nettoyage...');
  
  try {
    // Supprimer le livre créé (si existe)
    if (bookId) {
      await axios.delete(`${API_URL}/books/${bookId}`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      console.log(`   ✅ Livre ${bookId} supprimé`);
    }
    
    // Fermer la connexion PostgreSQL
    await pool.end();
    console.log('   ✅ Connexion PostgreSQL fermée');
    
  } catch (error) {
    console.error('   ⚠️  Erreur nettoyage:', error.response?.data?.error || error.message);
  }
}

async function runAllTests() {
  try {
    // Tests de base
    await createAdminUser();
    await createMemberUser();
    
    // Tests API
    const publicTests = await testPublicEndpoints();
    const crudTests = await testBasicCRUD();
    
    // Affichage des résultats
    console.log('\n' + '='.repeat(50));
    console.log('📊 RÉSULTATS DES TESTS');
    console.log('='.repeat(50));
    
    if (publicTests && crudTests) {
      console.log('🎉 TOUS LES TESTS DE BASE PASSÉS !');
      console.log('\n✅ Ce qui a été validé :');
      console.log('   • Création d\'un administrateur');
      console.log('   • Création d\'un membre');
      console.log('   • Endpoints publics fonctionnels');
      console.log('   • CRUD complet sur les livres avec authentification');
      console.log('\n🚀 Vous êtes prêt pour tester les prêts et réservations !');
    } else {
      console.log('⚠️  Certains tests ont échoué');
      console.log('\n🔧 Prochaines étapes :');
      console.log('   1. Vérifiez que le serveur tourne (npm run dev)');
      console.log('   2. Vérifiez la connexion à PostgreSQL');
      console.log('   3. Testez manuellement avec Postman');
    }
    
    console.log('='.repeat(50));
    
  } catch (error) {
    console.error('\n💥 ERREUR FATALE :', error.message);
    console.log('\n🔧 Débogage rapide :');
    console.log('   1. Le serveur backend tourne-t-il ? (npm run dev)');
    console.log('   2. PostgreSQL est-il démarré ?');
    console.log('   3. Votre fichier .env est-il correct ?');
  } finally {
    await cleanup();
  }
}

// Exécution
runAllTests();

/*
// backend/scripts/test-phase4.js
const axios = require('axios');
require('dotenv').config();

const API_URL = 'http://localhost:5000/api';
let adminToken = null;
let memberToken = null;
let memberUserId = null;
let bookId = null;
let bookCopyId = null;
let loanId = null;
let reservationId = null;

console.log('🧪 ===== TESTS PHASE 4 - Système de Prêts & Réservations =====\n');

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testAuthentication() {
  console.log('1. 🔐 Authentification des utilisateurs de test...');
  
  try {
    // Inscription d'un membre
    const registerRes = await axios.post(`${API_URL}/auth/register`, {
      email: `membre.test${Date.now()}@example.com`,
      password: 'password123',
      membership_end_date: null,
      first_name: 'Membre',
      last_name: 'Test'
    });
    
    memberToken = registerRes.data.data.token;
    memberUserId = registerRes.data.data.user.id;
    console.log('   ✅ Membre créé\n');
    //console.log('memberToken : ',memberToken);
   //console.log('memberUserId : ',memberUserId);
    
    // Connexion admin (supposons qu'il existe déjà)
    const loginRes = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@bibliotheque.fr',
      password: 'password123'
    });
    
    adminToken = loginRes.data.data.token;
    console.log('   ✅ Admin connecté');
    
  } catch (error) {
    //console.error(error.response);
    console.error('   ❌ Erreur auth:', error.response?.data?.error || error.message);
    process.exit(1);
  }
}

async function testBookAndCopy() {
  console.log('\n2. 📚 Préparation livre et exemplaire...');
  
  try {
    // Créer un livre
    const bookRes = await axios.post(`${API_URL}/books`, {
      isbn: `978-test-${Date.now()}`,
      title: 'Livre Test pour Prêt',
      publication_year: 2024,
      language: 'Français',
      description: 'Livre utilisé pour tester le système de prêts'
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    bookId = bookRes.data.data.id;
    console.log(`   ✅ Livre créé (ID: ${bookId})`);
    
    // Créer un exemplaire
    const copyRes = await axios.post(`${API_URL}/book-copies`, {
      book_id: bookId,
      barcode: `TEST-${Date.now()}`,
      status: 'available'
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    bookCopyId = copyRes.data.data.id;
    console.log(`   ✅ Exemplaire créé (ID: ${bookCopyId})`);
    
  } catch (error) {
    console.error('   ❌ Erreur livre/exemplaire:', error.response?.data?.error || error.message);
    process.exit(1);
  }
}

async function testLoanSystem() {
  console.log('\n3. 📖 Tests du système de prêts...');
  
  try {
    // a) Emprunter un livre
    console.log('   a) Emprunt d\'un livre...');
    const loanRes = await axios.post(`${API_URL}/loans`, {
      user_id: memberUserId,
      book_copy_id: bookCopyId
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    loanId = loanRes.data.data.id;
    console.log(`      ✅ Prêt créé (ID: ${loanId})`);
    
    // b) Vérifier que l'exemplaire n'est plus disponible
    await sleep(1000);
    const copyRes = await axios.get(`${API_URL}/book-copies/${bookCopyId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (copyRes.data.data.status === 'borrowed') {
      console.log('      ✅ Exemplaire marqué comme "borrowed"');
    } else {
      console.log('      ❌ Statut incorrect:', copyRes.data.data.status);
    }
    
    // c) Lister les prêts actifs du membre
    const memberLoansRes = await axios.get(`${API_URL}/loans?user_id=${memberUserId}&status=active`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (memberLoansRes.data.data.length > 0) {
      console.log(`      ✅ ${memberLoansRes.data.data.length} prêt(s) actif(s) trouvé(s)`);
    }
    
    // d) Retourner le livre
    console.log('   b) Retour du livre...');
    const returnRes = await axios.put(`${API_URL}/loans/${loanId}/return`, {}, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    console.log(`      ✅ Livre retourné, statut: ${returnRes.data.data.status}`);
    
    // e) Vérifier que l'exemplaire est à nouveau disponible
    await sleep(1000);
    const copyRes2 = await axios.get(`${API_URL}/book-copies/${bookCopyId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (copyRes2.data.data.status === 'available') {
      console.log('      ✅ Exemplaire de nouveau disponible');
    }
    
  } catch (error) {
    console.error('   ❌ Erreur système de prêts:', error.response?.data?.error || error.message);
  }
}

async function testReservationSystem() {
  console.log('\n4. 📋 Tests du système de réservations...');
  
  try {
    // a) Mettre l'exemplaire comme emprunté pour tester la réservation
    await axios.post(`${API_URL}/loans`, {
      user_id: memberUserId,
      book_copy_id: bookCopyId
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    console.log('   a) Livre emprunté (pour tester réservation)');
    
    // b) Réserver le livre (par un autre utilisateur)
    console.log('   b) Réservation du livre...');
    const reservationRes = await axios.post(`${API_URL}/reservations`, {
      user_id: memberUserId,
      book_id: bookId
    }, {
      headers: { Authorization: `Bearer ${memberToken}` }
    });
    
    reservationId = reservationRes.data.data.id;
    console.log(`      ✅ Réservation créée (ID: ${reservationId})`);
    
    // c) Vérifier les réservations en attente
    const pendingRes = await axios.get(`${API_URL}/reservations?status=pending`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (pendingRes.data.data.length > 0) {
      console.log(`      ✅ ${pendingRes.data.data.length} réservation(s) en attente`);
    }
    
    // d) Retourner le livre et vérifier que la réservation est traitée
    console.log('   c) Retour du livre et traitement réservation...');
    
    // Trouver le prêt actif
    const activeLoansRes = await axios.get(`${API_URL}/loans?book_copy_id=${bookCopyId}&status=active`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (activeLoansRes.data.data.length > 0) {
      const activeLoanId = activeLoansRes.data.data[0].id;
      
      // Retourner le livre
      await axios.put(`${API_URL}/loans/${activeLoanId}/return`, {}, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      
      // Vérifier statut réservation
      await sleep(1500);
      const reservationCheckRes = await axios.get(`${API_URL}/reservations/${reservationId}`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      
      console.log(`      ✅ Statut réservation après retour: ${reservationCheckRes.data.data.status}`);
    }
    
    // Nettoyage
    await axios.delete(`${API_URL}/reservations/${reservationId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
  } catch (error) {
    console.error('   ❌ Erreur système de réservations:', error.response?.data?.error || error.message);
  }
}

async function testLateReturns() {
  console.log('\n5. ⏰ Tests des retards...');
  
  try {
    // Créer un prêt avec une date de retour passée
    const lateLoanRes = await axios.post(`${API_URL}/loans/test-late`, {
      user_id: memberUserId,
      book_copy_id: bookCopyId,
      days_late: 5  // 5 jours de retard
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    const lateLoanId = lateLoanRes.data.data.id;
    
    // Vérifier le statut "overdue"
    const loanStatusRes = await axios.get(`${API_URL}/loans/${lateLoanId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (loanStatusRes.data.data.status === 'overdue') {
      console.log('   ✅ Prêt en retard correctement détecté');
      
      // Vérifier calcul de l'amende
      if (loanStatusRes.data.data.fine_amount > 0) {
        console.log(`   ✅ Amende calculée: ${loanStatusRes.data.data.fine_amount} €`);
      }
    }
    
    // Nettoyage
    await axios.put(`${API_URL}/loans/${lateLoanId}/return`, {}, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
  } catch (error) {
    console.error('   ❌ Erreur tests retards:', error.response?.data?.error || error.message);
  }
}

async function testStatistics() {
  console.log('\n6. 📊 Tests des statistiques...');
  
  try {
    // Statistiques globales
    const statsRes = await axios.get(`${API_URL}/stats/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    console.log('   📈 Statistiques système:');
    console.log(`      - Livres: ${statsRes.data.data.total_books}`);
    console.log(`      - Exemplaires: ${statsRes.data.data.total_copies}`);
    console.log(`      - Prêts actifs: ${statsRes.data.data.active_loans}`);
    console.log(`      - Membres: ${statsRes.data.data.total_members}`);
    
    // Statistiques utilisateur
    const userStatsRes = await axios.get(`${API_URL}/users/${memberUserId}/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    console.log('   👤 Statistiques utilisateur:');
    console.log(`      - Prêts totaux: ${userStatsRes.data.data.total_loans}`);
    console.log(`      - Prêts en cours: ${userStatsRes.data.data.active_loans}`);
    
  } catch (error) {
    console.error('   ❌ Erreur statistiques:', error.response?.data?.error || error.message);
  }
}

async function runAllTests() {
  try {
    await testAuthentication();
    await testBookAndCopy();
    await testLoanSystem();
    await testReservationSystem();
    await testLateReturns();
    await testStatistics();
    
    console.log('\n🎉 ===== TOUS LES TESTS TERMINÉS AVEC SUCCÈS =====');
    console.log('\n📋 Résumé:');
    console.log('   ✅ Authentification');
    console.log('   ✅ Système de prêts (emprunt/retour)');
    console.log('   ✅ Système de réservations');
    console.log('   ✅ Gestion des retards');
    console.log('   ✅ Statistiques');
    console.log('\n🚀 La Phase 4 est validée !');
    
  } catch (error) {
    console.error('\n💥 Erreur lors des tests:', error.message);
    process.exit(1);
  }
}

// Exécution
runAllTests();
*/