// test-ultra-simple-fixed.js
const axios = require('axios');

(async () => {
  console.log('🎯 Test ultime - Corrigé pour ISBN trop long\n');
  
  try {
    // 1. Créer un ADMIN directement
    console.log('1. Création ADMIN direct...');
    const adminRes = await axios.post('http://localhost:5000/api/auth/register', {
      email: 'superadmin' + Date.now() + '@test.com', // Unique à chaque test
      password: 'password123',
      first_name: 'Super',
      last_name: 'Admin'
      // Note: Le rôle 'admin' sera peut-être ignoré, on le corrigera après
    });
    
    const token = adminRes.data.data.token;
    const userId = adminRes.data.data.user.id;
    console.log('✅ Utilisateur créé, ID:', userId);
    console.log('✅ Token:', token.substring(0, 30) + '...\n');
    
    // 2. Promouvoir en admin via une requête SQL manuelle
    console.log('⚠️  Promotion en admin nécessaire :');
    console.log('   Exécutez dans PostgreSQL :');
    console.log(`   UPDATE users SET role = 'admin' WHERE id = ${userId};`);
    console.log('   Puis appuyez sur Entrée pour continuer...');
    
    // Attendre la modification manuelle
    await new Promise(resolve => {
      const readline = require('readline').createInterface({
        input: process.stdin,
        output: process.stdout
      });
      readline.question('', () => {
        readline.close();
        resolve();
      });
    });
    
    // 3. Se reconnecter pour avoir le token avec le bon rôle
    console.log('\n3. Reconnexion pour obtenir nouveau token...');
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: adminRes.data.data.user.email,
      password: 'password123'
    });
    
    const adminToken = loginRes.data.data.token;
    console.log('✅ Nouveau token admin obtenu\n');
    
    // 4. Créer un livre avec ISBN COURT
    console.log('4. Test création livre...');
    const timestamp = Date.now();
    // Générer un ISBN court (max 20 caractères)
    const shortIsbn = 'test-' + (timestamp % 1000000); // 6 chiffres max
    
    console.log(`   ISBN généré: ${shortIsbn} (${shortIsbn.length} caractères)`);
    
    const bookRes = await axios.post('http://localhost:5000/api/books', {
      title: 'Mon Premier Livre',
      isbn: shortIsbn, // ISBN COURT maintenant
      publication_year: 2024,
      language: 'Français'
    }, {
      headers: { 
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ Livre créé avec succès!');
    console.log('📖 ID:', bookRes.data.data.id);
    console.log('📖 Titre:', bookRes.data.data.title);
    console.log('📖 ISBN:', bookRes.data.data.isbn);
    
    // 5. Vérifier en récupérant le livre
    console.log('\n5. Vérification du livre créé...');
    const verifyRes = await axios.get(`http://localhost:5000/api/books/${bookRes.data.data.id}`);
    console.log('✅ Livre trouvé:', verifyRes.data.data.title);
    
    // 6. Nettoyage (optionnel)
    console.log('\n6. Nettoyage...');
    await axios.delete(`http://localhost:5000/api/books/${bookRes.data.data.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('✅ Livre supprimé');
    
  } catch (error) {
    console.error('\n💥 ERREUR COMPLÈTE:');
    console.error('Status:', error.response?.status);
    console.error('Message:', error.response?.data?.error || error.message);
    
    if (error.response?.data?.message) {
      console.error('Détails:', error.response.data.message);
    }
    
    // Détails spécifiques pour erreur PostgreSQL
    if (error.response?.data?.error?.includes('valeur trop longue')) {
      console.error('\n🔍 DIAGNOSTIC:');
      console.error('L\'ISBN est trop long pour la colonne VARCHAR(20)');
      console.error('Solution: Utilisez un ISBN plus court (< 20 caractères)');
    }
  }
})();
/*




// test-ultra-simple.js
const axios = require('axios');

(async () => {
  console.log('🎯 Test ultime - Création directe admin\n');
  
  try {
    // 1. Créer un ADMIN directement
    console.log('1. Création ADMIN direct...');
    const adminRes = await axios.post('http://localhost:5000/api/auth/register', {
      email: 'superadmin@test.com',
      password: 'password123',
      first_name: 'Super',
      last_name: 'Admin',
      role: 'admin'  // Essayez de passer le rôle directement
    });
    
    const token = adminRes.data.data.token;
    console.log('✅ Token admin:', token.substring(0, 30) + '...\n');
    
    // 2. Vérifier le profil
    console.log('2. Vérification profil...');
    const profile = await axios.get('http://localhost:5000/api/auth/profile', {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log('✅ Rôle:', profile.data.data.user.role);
    console.log('✅ Email:', profile.data.data.user.email, '\n');
    
    // 3. Créer un livre
    console.log('3. Test création livre...');
    const bookRes = await axios.post('http://localhost:5000/api/books', {
      title: 'Mon Premier Livre',
      isbn: '978-test-' + Date.now(),
      publication_year: 2024
    }, {
      headers: { 
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ Livre créé avec succès!');
    console.log('📖 ID:', bookRes.data.data.id);
    console.log('📖 Titre:', bookRes.data.data.title);
    
  } catch (error) {
    console.error('\n💥 ERREUR COMPLÈTE:');
    console.error('Status:', error.response?.status);
    console.error('Message:', error.response?.data?.error || error.message);
    console.error('URL:', error.config?.url);
    console.error('Method:', error.config?.method);
    
    if (error.response?.data?.message) {
      console.error('Détails:', error.response.data.message);
    }
  }
})();
*/