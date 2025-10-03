/**
 * Setup global pour les tests Jest
 * Configure l'environnement de test et les utilitaires globaux
 */

// Configuration des variables d'environnement pour les tests
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/guinee_avicole_test";
process.env.JWT_SECRET = "test_jwt_secret_key";
process.env.JWT_REFRESH_SECRET = "test_refresh_secret_key";
process.env.JWT_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "7d";
process.env.PORT = "5001";
process.env.BCRYPT_ROUNDS = "4"; // Plus rapide pour les tests
process.env.RATE_LIMIT_WINDOW_MS = "900000";
process.env.RATE_LIMIT_MAX_REQUESTS = "1000";
process.env.UPLOAD_PATH = "./test-uploads";
process.env.MAX_FILE_SIZE = "5242880";
process.env.CORS_ORIGIN = "http://localhost:3000";

// Configuration SMTP pour les tests
process.env.SMTP_HOST = "smtp.test.com";
process.env.SMTP_PORT = "587";
process.env.SMTP_USER = "test@example.com";
process.env.SMTP_PASS = "testpassword";
process.env.EMAIL_FROM = "noreply@test.com";
process.env.APP_NAME = "Guinée Avicole Test";
process.env.APP_URL = "http://localhost:3000";

// Configuration des limites pour les avis
process.env.REVIEW_MIN_RATING = "1";
process.env.REVIEW_MAX_RATING = "5";
process.env.REVIEW_MIN_COMMENT_LENGTH = "10";
process.env.REVIEW_MAX_COMMENT_LENGTH = "2000";
process.env.REVIEW_MAX_FLAGS = "5";
process.env.REVIEW_AUTO_APPROVE = "true";
process.env.REVIEW_NOTIFY_ON_NEW = "true";
process.env.REVIEW_NOTIFY_ON_FLAG = "true";

// Configuration des timeouts
jest.setTimeout(10000);

// Suppression des logs console pendant les tests (optionnel)
if (process.env.NODE_ENV === "test") {
  console.log = jest.fn();
  console.error = jest.fn();
  console.warn = jest.fn();
}

// Fonction utilitaire pour nettoyer les bases de données
global.cleanDatabase = async (mongoose) => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    const collection = collections[key];
    await collection.deleteMany();
  }
};

// Fonction utilitaire pour créer des utilisateurs de test
global.createTestUser = async (User, userData = {}) => {
  const defaultUser = {
    firstName: "Test",
    lastName: "User",
    email: `test.${Date.now()}@example.com`,
    phone: `224${Math.floor(Math.random() * 100000000)
      .toString()
      .padStart(8, "0")}`,
    password: "Test123!",
    city: "Test City",
    district: "Test District",
    role: "client",
    ...userData,
  };

  return await User.create(defaultUser);
};

// Fonction utilitaire pour générer des tokens de test
global.generateTestToken = (user) => {
  return user.generateAccessToken();
};

// Gestion des erreurs non capturées
process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
});
