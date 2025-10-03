/**
 * Serveur de développement simplifié
 * Pour tester l'API sans les fonctionnalités complètes
 */

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const config = require("./config/dev");
const authRoutes = require("./routes/auth");

// Création de l'application Express
const app = express();

// Connexion à MongoDB
mongoose
  .connect(config.mongodb.uri, config.mongodb.options)
  .then(() => {
    console.log("✅ Connecté à MongoDB avec succès");
  })
  .catch((error) => {
    console.error("❌ Erreur de connexion à MongoDB:", error);
    process.exit(1);
  });

// Middlewares de sécurité
app.use(helmet());
app.use(
  cors({
    origin: config.cors.origin,
    credentials: true,
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: config.security.rateLimit.windowMs,
  max: config.security.rateLimit.maxRequests,
  message: {
    success: false,
    message: "Trop de requêtes depuis cette IP, veuillez réessayer plus tard.",
  },
});
app.use("/api/", limiter);

// Middleware pour parser le JSON
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Middleware de logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Routes de l'API
app.use("/api/auth", authRoutes);

// Route de santé
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API GuinéeAvicole opérationnelle",
    timestamp: new Date().toISOString(),
    environment: config.server.nodeEnv,
  });
});

// Route racine
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Bienvenue sur l'API GuinéeAvicole (Dev)",
    version: "1.0.0",
    health: "/health",
  });
});

// Middleware de gestion des erreurs 404
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} non trouvée`,
  });
});

// Middleware de gestion globale des erreurs
app.use((error, req, res, next) => {
  console.error("Erreur globale:", error);

  // Erreurs de validation Mongoose
  if (error.name === "ValidationError") {
    const validationErrors = Object.values(error.errors).map((err) => ({
      field: err.path,
      message: err.message,
    }));

    return res.status(400).json({
      success: false,
      message: "Erreur de validation",
      errors: validationErrors,
    });
  }

  // Erreurs de duplication MongoDB
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue)[0];
    return res.status(400).json({
      success: false,
      message: `Un enregistrement avec ce ${field} existe déjà`,
    });
  }

  // Erreur par défaut
  res.status(error.status || 500).json({
    success: false,
    message: error.message || "Erreur interne du serveur",
    error: config.server.nodeEnv === "development" ? error.message : undefined,
  });
});

// Démarrage du serveur
const PORT = config.server.port;
app.listen(PORT, () => {
  console.log(`🚀 Serveur de développement démarré sur le port ${PORT}`);
  console.log(`🏥 Santé de l'API: http://localhost:${PORT}/health`);
  console.log(`🌍 Environnement: ${config.server.nodeEnv}`);
});

module.exports = app;
