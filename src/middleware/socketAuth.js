const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Middleware d'authentification pour Socket.IO
 */
const socketAuth = async (socket, next) => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return next(new Error('Token d\'authentification manquant'));
    }

    // Vérifier le token JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Récupérer l'utilisateur
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return next(new Error('Utilisateur non trouvé'));
    }

    // Attacher l'utilisateur au socket
    socket.user = user;
    next();
  } catch (error) {
    console.error('Erreur d\'authentification Socket.IO:', error);
    next(new Error('Token invalide'));
  }
};

module.exports = socketAuth;
