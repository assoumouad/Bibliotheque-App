// debug-simple.js - Tests très simples
const axios = require('axios');

console.log('🔧 Débogage étape par étape...\n');

async function testStepByStep() {
  try {
    // 1. Test santé
    console.log('1. Test santé...');
    const health = await axios.get('http://localhost:5000/api/health');
    console.log('✅ Santé:', health.data.message);
    
    // 2. Créer un utilisateur normal
    console.log('\n2. Création utilisateur...');
    const timestamp = Date.now();
    const email = `user${timestamp}@test.com`;
    
    const register = await axios.post('http://localhost:5000/api/auth/register', {
      email,
      password: 'password123',
      first_name: 'Test',
      last_name: 'User'
    });
    
    const token = register.data.data.token;
    console.log('✅ Utilisateur créé, token:', token.substring(0, 20) + '...');
    
    // 3. Tester la création de livre SANS admin (devrait échouer)
    console.log('\n3. Test création livre avec utilisateur normal...');
    try {
      const book = await axios.post('http://localhost:5000/api/books', {
        title: 'Test Livre',
        isbn: '978-test-' + timestamp
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('❌ ÉTONNANT: Livre créé sans être admin!');
    } catch (error) {
      console.log('✅ Attendue: Erreur', error.response?.status, error.response?.data?.error);
    }
    
    // 4. Vérifier que l'utilisateur est bien 'member' et non 'admin'
    console.log('\n4. Vérification rôle utilisateur...');
    const profile = await axios.get('http://localhost:5000/api/auth/profile', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ Rôle:', profile.data.data.user.role);
    
  } catch (error) {
    console.error('💥 Erreur:', error.response?.data || error.message);
  }
}

testStepByStep();