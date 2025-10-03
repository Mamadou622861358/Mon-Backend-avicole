/**
 * Serveur principal de l'API GuinéeAvicole
 */

const mongoose = require("mongoose");
const config = require("./config");
const { server, io } = require('./app');

// Connexion à MongoDB avec mode fallback
const startServer = () => {
  const PORT = process.env.PORT || 5001;
  
  const serverInstance = server.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur le port ${PORT}`);
    console.log(`📡 Mode: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🌐 API disponible sur: http://localhost:${PORT}/api/v1`);
  });

  serverInstance.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`❌ Port ${PORT} déjà utilisé, essai du port ${PORT + 1}`);
      const fallbackServer = server.listen(PORT + 1, () => {
        console.log(`🚀 Serveur démarré sur le port ${PORT + 1}`);
        console.log(`📡 Mode: ${process.env.NODE_ENV || 'development'}`);
        console.log(`🌐 API disponible sur: http://localhost:${PORT + 1}/api/v1`);
      });
      
      fallbackServer.on('error', (fallbackErr) => {
        console.error('❌ Impossible de démarrer le serveur:', fallbackErr);
        process.exit(1);
      });
    } else {
      console.error('❌ Erreur serveur:', err);
      process.exit(1);
    }
  });

  global.serverInstance = serverInstance;
  return serverInstance;
};

if (config.mongodb.uri) {
  // Mode avec MongoDB
  mongoose
    .connect(config.mongodb.uri, config.mongodb.options)
    .then(() => {
      console.log("✅ Connecté à MongoDB avec succès");
      startServer();
    })
    .catch((error) => {
      console.error("❌ Erreur de connexion à MongoDB:", error);
      console.log("⚠️ Démarrage en mode développement sans base de données");
      startServer();
    });
} else {
  // Mode développement sans MongoDB
  console.log("⚠️ MongoDB non configuré - Mode développement");
  console.log("ℹ️ Les données seront simulées");
  startServer();
}

// Gestion des erreurs non capturées
process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  if (global.serverInstance) {
    global.serverInstance.close(() => {
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
});

process.on('SIGTERM', () => {
  console.log('👋 SIGTERM RECEIVED. Shutting down gracefully');
  server.close(() => {
    console.log('💥 Process terminated!');
  });
});
