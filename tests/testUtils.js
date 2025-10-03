const mongoose = require('mongoose');
const User = require('../src/models/User');
const jwt = require('jsonwebtoken');
const config = require('config');

/**
 * Crée un utilisateur de test
 * @param {Object} userData - Données de l'utilisateur
 * @returns {Promise<Object>} Utilisateur créé
 */
const createTestUser = async (userData = {}) => {
  const defaultUser = {
    firstName: 'Test',
    lastName: 'User',
    email: 'test@example.com',
    password: 'test1234',
    role: 'user',
    isEmailVerified: true,
    ...userData
  };

  // Hacher le mot de passe
  const user = new User(defaultUser);
  await user.save();
  
  // Retourner l'utilisateur avec le mot de passe en clair pour les tests
  return {
    ...user.toObject(),
    password: defaultUser.password
  };
};

/**
 * Obtient un token JWT pour un utilisateur
 * @param {string} email - Email de l'utilisateur
 * @param {string} password - Mot de passe de l'utilisateur
 * @returns {Promise<string>} Token JWT
 */
const getAuthToken = async (email, password) => {
  const user = await User.findOne({ email });
  
  if (!user) {
    throw new Error('Utilisateur non trouvé');
  }
  
  const isMatch = await user.comparePassword(password);
  
  if (!isMatch) {
    throw new Error('Mot de passe incorrect');
  }
  
  // Créer et retourner un token JWT
  const payload = {
    user: {
      id: user._id,
      role: user.role
    }
  };
  
  return jwt.sign(
    payload,
    config.get('jwtSecret'),
    { expiresIn: '24h' }
  );
};

/**
 * Vide une collection spécifique dans la base de données
 * @param {string} modelName - Nom du modèle à vider
 * @returns {Promise<void>}
 */
const clearDatabase = async (modelName) => {
  const model = mongoose.model(modelName);
  await model.deleteMany({});
};

/**
 * Vide toutes les collections de la base de données
 * @returns {Promise<void>}
 */
const clearAllCollections = async () => {
  const collections = Object.keys(mongoose.connection.collections);
  
  for (const collectionName of collections) {
    const collection = mongoose.connection.collections[collectionName];
    try {
      await collection.deleteMany({});
    } catch (error) {
      // Gérer les erreurs potentielles (comme les collections non existantes)
      if (error.message !== 'ns not found') throw error;
    }
  }
};

module.exports = {
  createTestUser,
  getAuthToken,
  clearDatabase,
  clearAllCollections
};
