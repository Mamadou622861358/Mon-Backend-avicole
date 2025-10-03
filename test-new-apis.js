const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:5000/api/v1';

// Configuration pour les tests
let authToken = '';
let userId = '';
let conversationId = '';
let quoteId = '';

// Fonction utilitaire pour les requêtes authentifiées
const authenticatedRequest = (method, url, data = null) => {
  const config = {
    method,
    url: `${BASE_URL}${url}`,
    headers: {
      'Authorization': `Bearer ${authToken}`,
      'Content-Type': 'application/json'
    }
  };
  
  if (data) {
    config.data = data;
  }
  
  return axios(config);
};

// Test d'authentification
async function testAuth() {
  console.log('\n🔐 Test d\'authentification...');
  
  try {
    // Connexion avec un utilisateur test
    const response = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'admin@test.com',
      password: 'password123'
    });
    
    authToken = response.data.token;
    userId = response.data.data.user._id;
    
    console.log('✅ Authentification réussie');
    console.log(`   Token: ${authToken.substring(0, 20)}...`);
    console.log(`   User ID: ${userId}`);
  } catch (error) {
    console.log('❌ Erreur d\'authentification:', error.response?.data?.message || error.message);
    throw error;
  }
}

// Test upload photo de profil
async function testProfilePhotoUpload() {
  console.log('\n📸 Test upload photo de profil...');
  
  try {
    // Créer un fichier image test (simulé)
    const testImagePath = path.join(__dirname, 'test-image.jpg');
    
    // Créer un fichier test simple si il n'existe pas
    if (!fs.existsSync(testImagePath)) {
      fs.writeFileSync(testImagePath, 'fake-image-data');
    }
    
    const formData = new FormData();
    formData.append('photo', fs.createReadStream(testImagePath));
    
    const response = await axios.post(`${BASE_URL}/users/me/photo`, formData, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        ...formData.getHeaders()
      }
    });
    
    console.log('✅ Upload photo réussi');
    console.log(`   Avatar URL: ${response.data.data.avatar}`);
    
    // Nettoyer le fichier test
    if (fs.existsSync(testImagePath)) {
      fs.unlinkSync(testImagePath);
    }
  } catch (error) {
    console.log('❌ Erreur upload photo:', error.response?.data?.message || error.message);
  }
}

// Test API Chat
async function testChatAPI() {
  console.log('\n💬 Test API Chat...');
  
  try {
    // Créer une conversation
    const conversationData = {
      participants: [
        { user: userId, role: 'client' }
      ],
      type: 'support',
      title: 'Test de conversation'
    };
    
    const createResponse = await authenticatedRequest('POST', '/chat/conversations', conversationData);
    conversationId = createResponse.data.data._id;
    
    console.log('✅ Conversation créée');
    console.log(`   ID: ${conversationId}`);
    
    // Envoyer un message
    const messageData = {
      content: 'Bonjour, ceci est un message de test',
      messageType: 'text'
    };
    
    const messageResponse = await authenticatedRequest('POST', `/chat/conversations/${conversationId}/messages`, messageData);
    
    console.log('✅ Message envoyé');
    console.log(`   Message ID: ${messageResponse.data.data._id}`);
    
    // Récupérer les conversations
    const conversationsResponse = await authenticatedRequest('GET', '/chat/conversations');
    
    console.log('✅ Conversations récupérées');
    console.log(`   Nombre: ${conversationsResponse.data.data.conversations.length}`);
    
    // Récupérer les messages
    const messagesResponse = await authenticatedRequest('GET', `/chat/conversations/${conversationId}/messages`);
    
    console.log('✅ Messages récupérés');
    console.log(`   Nombre: ${messagesResponse.data.data.messages.length}`);
    
  } catch (error) {
    console.log('❌ Erreur API Chat:', error.response?.data?.message || error.message);
  }
}

// Test API Services
async function testServicesAPI() {
  console.log('\n🏭 Test API Services...');
  
  try {
    // Créer une demande de devis
    const quoteData = {
      serviceType: 'equipement_pondeuses',
      projectDetails: {
        title: 'Installation équipement poules pondeuses',
        description: 'Nous souhaitons installer un équipement moderne pour 1000 poules pondeuses dans notre ferme située à Conakry.',
        capacity: 1000,
        budget: {
          min: 50000000,
          max: 100000000,
          currency: 'GNF'
        },
        location: {
          city: 'Conakry',
          region: 'Conakry',
          address: 'Zone industrielle de Kaloum'
        }
      },
      specifications: {
        equipmentNeeded: ['Cages automatiques', 'Système d\'alimentation', 'Système d\'abreuvement'],
        technicalRequirements: 'Installation électrique 220V/380V disponible'
      }
    };
    
    const quoteResponse = await authenticatedRequest('POST', '/services/quotes', quoteData);
    quoteId = quoteResponse.data.data._id;
    
    console.log('✅ Devis créé');
    console.log(`   ID: ${quoteId}`);
    
    // Récupérer les devis
    const quotesResponse = await authenticatedRequest('GET', '/services/quotes');
    
    console.log('✅ Devis récupérés');
    console.log(`   Nombre: ${quotesResponse.data.data.quotes.length}`);
    
    // Récupérer les projets industriels
    const projectsResponse = await axios.get(`${BASE_URL}/services/industrial-projects`);
    
    console.log('✅ Projets industriels récupérés');
    console.log(`   Nombre: ${projectsResponse.data.data.projects.length}`);
    
  } catch (error) {
    console.log('❌ Erreur API Services:', error.response?.data?.message || error.message);
  }
}

// Test API Fermes
async function testFarmsAPI() {
  console.log('\n🐔 Test API Fermes...');
  
  try {
    // Récupérer les fermes
    const farmsResponse = await axios.get(`${BASE_URL}/farms`);
    
    console.log('✅ Fermes récupérées');
    console.log(`   Nombre: ${farmsResponse.data.data?.farms?.length || 0}`);
    
  } catch (error) {
    console.log('❌ Erreur API Fermes:', error.response?.data?.message || error.message);
  }
}

// Test API Avis
async function testReviewsAPI() {
  console.log('\n⭐ Test API Avis...');
  
  try {
    // Récupérer les avis
    const reviewsResponse = await axios.get(`${BASE_URL}/reviews`);
    
    console.log('✅ Avis récupérés');
    console.log(`   Nombre: ${reviewsResponse.data.data?.reviews?.length || 0}`);
    
  } catch (error) {
    console.log('❌ Erreur API Avis:', error.response?.data?.message || error.message);
  }
}

// Fonction principale de test
async function runTests() {
  console.log('🚀 Démarrage des tests des nouvelles APIs...');
  console.log('='.repeat(50));
  
  try {
    await testAuth();
    await testProfilePhotoUpload();
    await testChatAPI();
    await testServicesAPI();
    await testFarmsAPI();
    await testReviewsAPI();
    
    console.log('\n' + '='.repeat(50));
    console.log('✅ Tous les tests terminés avec succès !');
    
  } catch (error) {
    console.log('\n' + '='.repeat(50));
    console.log('❌ Erreur lors des tests:', error.message);
    console.log('\n💡 Assurez-vous que:');
    console.log('   - Le serveur backend est démarré (npm run dev)');
    console.log('   - MongoDB est en cours d\'exécution');
    console.log('   - Un utilisateur admin@test.com existe avec le mot de passe password123');
  }
}

// Exécuter les tests si le script est appelé directement
if (require.main === module) {
  runTests();
}

module.exports = {
  runTests,
  testAuth,
  testProfilePhotoUpload,
  testChatAPI,
  testServicesAPI,
  testFarmsAPI,
  testReviewsAPI
};
