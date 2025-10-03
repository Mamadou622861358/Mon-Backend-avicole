const mongoose = require('mongoose');
const User = require('../models/User');
const SystemConfig = require('../models/SystemConfig');
require('dotenv').config();

// Connexion à MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/guinee-avicole');
    console.log('✅ Connexion MongoDB réussie');
  } catch (error) {
    console.error('❌ Erreur connexion MongoDB:', error);
    process.exit(1);
  }
};

// Migration pour ajouter les champs de notifications aux utilisateurs existants
const migrateUserNotifications = async () => {
  console.log('🔄 Migration des notifications utilisateurs...');
  
  try {
    // Mettre à jour tous les utilisateurs qui n'ont pas les nouveaux champs
    const result = await User.updateMany(
      {
        $or: [
          { unreadNotifications: { $exists: false } },
          { notificationPreferences: { $exists: false } }
        ]
      },
      {
        $set: {
          unreadNotifications: 0,
          notificationPreferences: {
            email: true,
            push: true,
            orderUpdates: true,
            promotions: true,
            news: true
          }
        }
      }
    );
    
    console.log(`✅ ${result.modifiedCount} utilisateurs mis à jour avec les préférences de notifications`);
  } catch (error) {
    console.error('❌ Erreur lors de la migration des notifications:', error);
    throw error;
  }
};

// Migration pour créer la configuration système par défaut
const createSystemConfig = async () => {
  console.log('🔄 Création de la configuration système...');
  
  try {
    // Vérifier si la configuration existe déjà
    const existingConfig = await SystemConfig.findOne();
    
    if (existingConfig) {
      console.log('✅ Configuration système déjà existante');
      return;
    }
    
    // Créer la configuration par défaut
    const config = new SystemConfig({
      siteName: 'GuinéeAvicole',
      siteDescription: 'Plateforme de commerce avicole en Guinée',
      currency: 'GNF',
      taxRate: 0.18,
      shippingRates: {
        conakry: 25000,
        regions: 50000,
        freeShippingThreshold: 500000
      },
      paymentMethods: {
        cod: { enabled: true, name: 'Paiement à la livraison' },
        om: { enabled: true, name: 'Orange Money' },
        mobileMoneyMTN: { enabled: true, name: 'MTN Mobile Money' },
        bankTransfer: { enabled: true, name: 'Virement bancaire' }
      },
      system: {
        maintenanceMode: false,
        registrationEnabled: true,
        guestCheckout: false
      },
      features: {
        enableReviews: true,
        enableChat: true,
        enableFarms: true,
        enableServices: true,
        enableForums: true,
        enableWishlist: true,
        enableCompare: true
      }
    });
    
    await config.save();
    console.log('✅ Configuration système créée avec succès');
  } catch (error) {
    console.error('❌ Erreur lors de la création de la configuration:', error);
    throw error;
  }
};

// Migration pour nettoyer les données obsolètes
const cleanupObsoleteData = async () => {
  console.log('🔄 Nettoyage des données obsolètes...');
  
  try {
    // Supprimer les champs obsolètes des utilisateurs (si nécessaire)
    const userCleanup = await User.updateMany(
      {},
      {
        $unset: {
          // Ajouter ici les champs obsolètes à supprimer
          // obsoleteField: ""
        }
      }
    );
    
    console.log(`✅ Nettoyage terminé: ${userCleanup.modifiedCount} utilisateurs nettoyés`);
  } catch (error) {
    console.error('❌ Erreur lors du nettoyage:', error);
    throw error;
  }
};

// Migration pour créer les index nécessaires
const createIndexes = async () => {
  console.log('🔄 Création des index de performance...');
  
  try {
    // Index pour les notifications
    await mongoose.connection.db.collection('notifications').createIndex(
      { recipient: 1, isRead: 1, createdAt: -1 }
    );
    
    await mongoose.connection.db.collection('notifications').createIndex(
      { type: 1, isRead: 1 }
    );
    
    // Index pour les commandes
    await mongoose.connection.db.collection('orders').createIndex(
      { customer: 1, status: 1, createdAt: -1 }
    );
    
    await mongoose.connection.db.collection('orders').createIndex(
      { orderNumber: 1 }
    );
    
    // Index pour les produits
    await mongoose.connection.db.collection('products').createIndex(
      { category: 1, status: 1, createdAt: -1 }
    );
    
    await mongoose.connection.db.collection('products').createIndex(
      { seller: 1, status: 1 }
    );
    
    // Index pour les fermes
    await mongoose.connection.db.collection('farms').createIndex(
      { owner: 1, isVerified: 1 }
    );
    
    await mongoose.connection.db.collection('farms').createIndex(
      { 'address.city': 1, 'address.region': 1 }
    );
    
    // Index pour les avis
    await mongoose.connection.db.collection('reviews').createIndex(
      { target: 1, targetModel: 1, status: 1 }
    );
    
    await mongoose.connection.db.collection('reviews').createIndex(
      { author: 1, createdAt: -1 }
    );
    
    console.log('✅ Index créés avec succès');
  } catch (error) {
    console.error('❌ Erreur lors de la création des index:', error);
    // Ne pas faire échouer la migration pour les index
  }
};

// Migration pour mettre à jour les rôles utilisateurs
const updateUserRoles = async () => {
  console.log('🔄 Mise à jour des rôles utilisateurs...');
  
  try {
    // S'assurer que tous les utilisateurs ont un rôle valide
    const result = await User.updateMany(
      { role: { $exists: false } },
      { $set: { role: 'client' } }
    );
    
    console.log(`✅ ${result.modifiedCount} utilisateurs mis à jour avec le rôle par défaut`);
  } catch (error) {
    console.error('❌ Erreur lors de la mise à jour des rôles:', error);
    throw error;
  }
};

// Fonction principale de migration
const runMigration = async () => {
  console.log('🚀 Démarrage de la migration de la base de données...');
  console.log('='.repeat(60));
  
  try {
    await connectDB();
    
    // Exécuter toutes les migrations
    await migrateUserNotifications();
    await createSystemConfig();
    await updateUserRoles();
    await cleanupObsoleteData();
    await createIndexes();
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ Migration terminée avec succès !');
    console.log('\n📊 Résumé des migrations:');
    console.log('   ✓ Notifications utilisateurs migrées');
    console.log('   ✓ Configuration système créée');
    console.log('   ✓ Rôles utilisateurs mis à jour');
    console.log('   ✓ Données obsolètes nettoyées');
    console.log('   ✓ Index de performance créés');
    
  } catch (error) {
    console.error('❌ Erreur lors de la migration:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Déconnexion de MongoDB');
  }
};

// Fonction pour rollback (si nécessaire)
const rollbackMigration = async () => {
  console.log('🔄 Rollback de la migration...');
  
  try {
    await connectDB();
    
    // Supprimer les nouveaux champs ajoutés
    await User.updateMany(
      {},
      {
        $unset: {
          unreadNotifications: "",
          notificationPreferences: ""
        }
      }
    );
    
    // Supprimer la configuration système
    await SystemConfig.deleteMany({});
    
    console.log('✅ Rollback terminé');
  } catch (error) {
    console.error('❌ Erreur lors du rollback:', error);
  } finally {
    await mongoose.disconnect();
  }
};

// Exécuter la migration ou le rollback selon l'argument
if (require.main === module) {
  const action = process.argv[2];
  
  if (action === 'rollback') {
    rollbackMigration();
  } else {
    runMigration();
  }
}

module.exports = {
  runMigration,
  rollbackMigration,
  migrateUserNotifications,
  createSystemConfig,
  updateUserRoles,
  cleanupObsoleteData,
  createIndexes
};
