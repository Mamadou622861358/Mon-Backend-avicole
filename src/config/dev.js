/**
 * Configuration de développement
 */

module.exports = {
  mongodb: {
    uri: "mongodb://localhost:27017/guinee_avicole",
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },

  jwt: {
    secret: "dev_jwt_secret_key_change_in_production",
    refreshSecret: "dev_refresh_secret_key_change_in_production",
    expiresIn: "15m",
    refreshExpiresIn: "7d",
  },

  server: {
    port: 5000,
    nodeEnv: "development",
  },

  security: {
    bcryptRounds: 4, // Plus rapide pour le développement
    rateLimit: {
      windowMs: 900000,
      maxRequests: 1000,
    },
  },

  upload: {
    path: "./uploads",
    maxFileSize: 5242880,
  },

  cors: {
    origin: "http://localhost:3000",
  },
};
