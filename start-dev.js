/**
 * Script de démarrage pour le développement
 * Utilise la configuration de développement
 */

// Charger la configuration de développement
process.env.NODE_ENV = "development";
process.env.MONGODB_URI = "mongodb://localhost:27017/guinee_avicole";
process.env.JWT_SECRET = "dev_jwt_secret_key_change_in_production";
process.env.JWT_REFRESH_SECRET = "dev_refresh_secret_key_change_in_production";
process.env.JWT_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "7d";
process.env.PORT = "5000";
process.env.BCRYPT_ROUNDS = "4";
process.env.RATE_LIMIT_WINDOW_MS = "900000";
process.env.RATE_LIMIT_MAX_REQUESTS = "1000";
process.env.UPLOAD_PATH = "./uploads";
process.env.MAX_FILE_SIZE = "5242880";
process.env.CORS_ORIGIN = "http://localhost:3000";

// Démarrer le serveur
require("./src/server");
