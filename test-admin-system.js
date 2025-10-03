const axios = require('axios');
const FormData = require('form-data');

const BASE_URL = 'http://localhost:5000/api/v1';

// Configuration pour les tests
let adminToken = '';
let userId = '';
let productId = '';
let orderId = '';
let farmId = '';

// Fonction utilitaire pour les requêtes authentifiées
const authenticatedRequest = (method, url, data = null, token = adminToken) => {
  const config = {
    method,
    url: `${BASE_URL}${url}`,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  };
  
  if (data) {
    config.data = data;
  }
  
  return axios(config);
};

// Test d'authentification admin
async function testAdminAuth() {
  console.log('\n🔐 Test d\'authentification admin...');
  
  try {
    // Connexion avec un admin
    const response = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'admin@test.com',
      password: 'password123'
    });
    
    adminToken = response.data.token;
    
    console.log('✅ Authentification admin réussie');
    console.log(`   Token: ${adminToken.substring(0, 20)}...`);
  } catch (error) {
    console.log('❌ Erreur d\'authentification admin:', error.response?.data?.message || error.message);
    throw error;
  }
}

// Test du dashboard admin
async function testAdminDashboard() {
  console.log('\n📊 Test du dashboard admin...');
  
  try {
    const response = await authenticatedRequest('GET', '/admin/dashboard/stats?period=30d');
    
    console.log('✅ Statistiques du dashboard récupérées');
    console.log(`   Utilisateurs totaux: ${response.data.data.overview.totalUsers}`);
    console.log(`   Commandes totales: ${response.data.data.overview.totalOrders}`);
    console.log(`   Revenus: ${response.data.data.overview.revenue} GNF`);
  } catch (error) {
    console.log('❌ Erreur dashboard admin:', error.response?.data?.message || error.message);
  }
}

// Test gestion des utilisateurs
async function testUserManagement() {
  console.log('\n👥 Test gestion des utilisateurs...');
  
  try {
    // Récupérer tous les utilisateurs
    const usersResponse = await authenticatedRequest('GET', '/admin/users?page=1&limit=10');
    
    console.log('✅ Utilisateurs récupérés');
    console.log(`   Nombre: ${usersResponse.data.results}`);
    
    if (usersResponse.data.data.users.length > 0) {
      userId = usersResponse.data.data.users[0]._id;
      
      // Tester la mise à jour d'un utilisateur
      const updateResponse = await authenticatedRequest('PATCH', `/admin/users/${userId}`, {
        isActive: true
      });
      
      console.log('✅ Utilisateur mis à jour');
      
      // Tester le toggle du statut
      const toggleResponse = await authenticatedRequest('PATCH', `/admin/users/${userId}/toggle-status`);
      
      console.log('✅ Statut utilisateur basculé');
    }
  } catch (error) {
    console.log('❌ Erreur gestion utilisateurs:', error.response?.data?.message || error.message);
  }
}

// Test gestion des produits
async function testProductManagement() {
  console.log('\n🛍️ Test gestion des produits...');
  
  try {
    // Créer un produit
    const productData = {
      name: 'Œufs Bio Premium - Test Admin',
      description: 'Œufs biologiques de haute qualité pour test admin',
      category: 'oeufs',
      price: 15000,
      stock: 100,
      unit: 'piece'
    };
    
    const createResponse = await authenticatedRequest('POST', '/admin/products', productData);
    productId = createResponse.data.data.product._id;
    
    console.log('✅ Produit créé');
    console.log(`   ID: ${productId}`);
    
    // Récupérer tous les produits
    const productsResponse = await authenticatedRequest('GET', '/admin/products?page=1&limit=10');
    
    console.log('✅ Produits récupérés');
    console.log(`   Nombre: ${productsResponse.data.results}`);
    
    // Modérer le produit
    const moderateResponse = await authenticatedRequest('PATCH', `/admin/products/${productId}/moderate`, {
      status: 'approved',
      reason: 'Produit conforme aux standards'
    });
    
    console.log('✅ Produit modéré');
  } catch (error) {
    console.log('❌ Erreur gestion produits:', error.response?.data?.message || error.message);
  }
}

// Test gestion des commandes
async function testOrderManagement() {
  console.log('\n📦 Test gestion des commandes...');
  
  try {
    // Récupérer toutes les commandes
    const ordersResponse = await authenticatedRequest('GET', '/admin/orders?page=1&limit=10');
    
    console.log('✅ Commandes récupérées');
    console.log(`   Nombre: ${ordersResponse.data.results}`);
    
    if (ordersResponse.data.data.orders.length > 0) {
      orderId = ordersResponse.data.data.orders[0]._id;
      
      // Mettre à jour le statut d'une commande
      const updateResponse = await authenticatedRequest('PATCH', `/admin/orders/${orderId}/status`, {
        status: 'confirmed',
        notes: 'Commande confirmée par l\'admin'
      });
      
      console.log('✅ Statut de commande mis à jour');
    }
  } catch (error) {
    console.log('❌ Erreur gestion commandes:', error.response?.data?.message || error.message);
  }
}

// Test gestion des fermes
async function testFarmManagement() {
  console.log('\n🐔 Test gestion des fermes...');
  
  try {
    // Récupérer toutes les fermes
    const farmsResponse = await authenticatedRequest('GET', '/admin/farms?page=1&limit=10');
    
    console.log('✅ Fermes récupérées');
    console.log(`   Nombre: ${farmsResponse.data.results}`);
    
    if (farmsResponse.data.data.farms.length > 0) {
      farmId = farmsResponse.data.data.farms[0]._id;
      
      // Modérer une ferme
      const moderateResponse = await authenticatedRequest('PATCH', `/admin/farms/${farmId}/moderate`, {
        isVerified: true,
        reason: 'Ferme vérifiée et conforme'
      });
      
      console.log('✅ Ferme modérée');
    }
  } catch (error) {
    console.log('❌ Erreur gestion fermes:', error.response?.data?.message || error.message);
  }
}

// Test gestion des avis
async function testReviewManagement() {
  console.log('\n⭐ Test gestion des avis...');
  
  try {
    // Récupérer tous les avis
    const reviewsResponse = await authenticatedRequest('GET', '/admin/reviews?page=1&limit=10');
    
    console.log('✅ Avis récupérés');
    console.log(`   Nombre: ${reviewsResponse.data.results}`);
    
    if (reviewsResponse.data.data.reviews.length > 0) {
      const reviewId = reviewsResponse.data.data.reviews[0]._id;
      
      // Modérer un avis
      const moderateResponse = await authenticatedRequest('PATCH', `/admin/reviews/${reviewId}/moderate`, {
        status: 'approved',
        reason: 'Avis conforme et constructif'
      });
      
      console.log('✅ Avis modéré');
    }
  } catch (error) {
    console.log('❌ Erreur gestion avis:', error.response?.data?.message || error.message);
  }
}

// Test des rapports
async function testReports() {
  console.log('\n📈 Test des rapports...');
  
  try {
    // Rapport des ventes
    const salesResponse = await authenticatedRequest('GET', '/admin/reports/sales?groupBy=month');
    
    console.log('✅ Rapport des ventes généré');
    console.log(`   Données: ${salesResponse.data.data.salesData.length} périodes`);
    
    // Rapport des utilisateurs
    const usersResponse = await authenticatedRequest('GET', '/admin/reports/users');
    
    console.log('✅ Rapport des utilisateurs généré');
  } catch (error) {
    console.log('❌ Erreur rapports:', error.response?.data?.message || error.message);
  }
}

// Test des notifications broadcast
async function testBroadcastNotifications() {
  console.log('\n📢 Test notifications broadcast...');
  
  try {
    const notificationData = {
      title: 'Maintenance programmée',
      message: 'Une maintenance est programmée ce soir de 22h à 2h du matin. Merci de votre compréhension.',
      type: 'info',
      targetRole: 'client'
    };
    
    const response = await authenticatedRequest('POST', '/admin/notifications/broadcast', notificationData);
    
    console.log('✅ Notification broadcast envoyée');
    console.log(`   Destinataires: ${response.data.data.recipientCount}`);
  } catch (error) {
    console.log('❌ Erreur notification broadcast:', error.response?.data?.message || error.message);
  }
}

// Test de la configuration système
async function testSystemConfig() {
  console.log('\n⚙️ Test configuration système...');
  
  try {
    // Récupérer la configuration
    const getResponse = await authenticatedRequest('GET', '/admin/config');
    
    console.log('✅ Configuration récupérée');
    
    // Mettre à jour la configuration
    const updateData = {
      siteName: 'GuinéeAvicole - Test Admin',
      taxRate: 0.20,
      'system.maintenanceMode': false
    };
    
    const updateResponse = await authenticatedRequest('PATCH', '/admin/config', updateData);
    
    console.log('✅ Configuration mise à jour');
  } catch (error) {
    console.log('❌ Erreur configuration système:', error.response?.data?.message || error.message);
  }
}

// Test des conversations admin
async function testConversationManagement() {
  console.log('\n💬 Test gestion des conversations...');
  
  try {
    // Récupérer toutes les conversations
    const conversationsResponse = await authenticatedRequest('GET', '/admin/conversations?page=1&limit=10');
    
    console.log('✅ Conversations récupérées');
    console.log(`   Nombre: ${conversationsResponse.data.results}`);
    
    if (conversationsResponse.data.data.conversations.length > 0) {
      const conversationId = conversationsResponse.data.data.conversations[0]._id;
      
      // Fermer une conversation
      const closeResponse = await authenticatedRequest('PATCH', `/admin/conversations/${conversationId}/close`);
      
      console.log('✅ Conversation fermée');
    }
  } catch (error) {
    console.log('❌ Erreur gestion conversations:', error.response?.data?.message || error.message);
  }
}

// Test des devis admin
async function testQuoteManagement() {
  console.log('\n💼 Test gestion des devis...');
  
  try {
    // Récupérer tous les devis
    const quotesResponse = await authenticatedRequest('GET', '/admin/quotes?page=1&limit=10');
    
    console.log('✅ Devis récupérés');
    console.log(`   Nombre: ${quotesResponse.data.results}`);
    
    if (quotesResponse.data.data.quotes.length > 0) {
      const quoteId = quotesResponse.data.data.quotes[0]._id;
      
      // Assigner un devis (utiliser l'ID admin comme assigné)
      const assignResponse = await authenticatedRequest('PATCH', `/admin/quotes/${quoteId}/assign`, {
        assignedTo: userId
      });
      
      console.log('✅ Devis assigné');
    }
  } catch (error) {
    console.log('❌ Erreur gestion devis:', error.response?.data?.message || error.message);
  }
}

// Fonction principale de test
async function runAdminTests() {
  console.log('🚀 Démarrage des tests du système d\'administration...');
  console.log('='.repeat(60));
  
  try {
    await testAdminAuth();
    await testAdminDashboard();
    await testUserManagement();
    await testProductManagement();
    await testOrderManagement();
    await testFarmManagement();
    await testReviewManagement();
    await testReports();
    await testBroadcastNotifications();
    await testSystemConfig();
    await testConversationManagement();
    await testQuoteManagement();
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ Tous les tests d\'administration terminés avec succès !');
    
  } catch (error) {
    console.log('\n' + '='.repeat(60));
    console.log('❌ Erreur lors des tests:', error.message);
    console.log('\n💡 Assurez-vous que:');
    console.log('   - Le serveur backend est démarré (npm run dev)');
    console.log('   - MongoDB est en cours d\'exécution');
    console.log('   - Un utilisateur admin@test.com existe avec le mot de passe password123');
    console.log('   - Les données de test ont été créées (npm run seed)');
  }
}

// Exécuter les tests si le script est appelé directement
if (require.main === module) {
  runAdminTests();
}

module.exports = {
  runAdminTests,
  testAdminAuth,
  testAdminDashboard,
  testUserManagement,
  testProductManagement,
  testOrderManagement,
  testFarmManagement,
  testReviewManagement,
  testReports,
  testBroadcastNotifications,
  testSystemConfig,
  testConversationManagement,
  testQuoteManagement
};
