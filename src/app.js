const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const cors = require("cors");
const morgan = require("morgan");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");
const xss = require("xss-clean");
const hpp = require("hpp");
const cookieParser = require("cookie-parser");
const compression = require("compression");
const path = require("path");
const AppError = require("./utils/appError");
const globalErrorHandler = require("./controllers/errorController");
const adminController = require("./controllers/adminController");

// Initialisation de l'application Express
const app = express();
const server = http.createServer(app);

// Configuration de Socket.IO
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Middleware pour ajouter io à l'objet req
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Initialiser le service de notifications avec Socket.IO (pour les émissions live)
try {
  const { initializeSocketIO } = require("./services/notificationService");
  initializeSocketIO(io);
} catch (e) {
  // Non bloquant si le service change
}

// Configuration des en-têtes de sécurité avec helmet
app.use(helmet());

// Middleware pour le logging en développement
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Configuration CORS (placer AVANT tout middleware/route)
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const allowedOrigins = [FRONTEND_URL, "http://localhost:5173"];
const corsConfig = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("CORS not allowed"), false);
  },
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
};
app.use(cors(corsConfig));
// Gérer explicitement les pré-vols
app.options("*", cors(corsConfig));

// Limite le nombre de requêtes pour éviter les attaques par force brute
const limiter = rateLimit({
  max: process.env.NODE_ENV === "development" ? 1000 : 300,
  windowMs: 15 * 60 * 1000, // 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message:
    "Trop de requêtes depuis cette adresse IP, veuillez réessayer plus tard.",
  skip: (req, res) => {
    const p = req.path || "";
    // Laisser passer les endpoints sensibles au polling / auth
    const bypassPrefixes = [
      "/api/v1/auth",
      "/api/v1/integrity",
      "/api/v1/events",
      "/api/v1/health",
    ];
    return (
      bypassPrefixes.some((prefix) => p.startsWith(prefix)) ||
      req.method === "OPTIONS"
    );
  },
});

app.use("/api", limiter);

// Middleware pour parser le corps des requêtes (augmenter la taille pour les uploads base64 de docs)
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));
app.use(cookieParser());

// Nettoyage des données contre les attaques NoSQL injection
app.use(mongoSanitize());

// Nettoyage contre les attaques XSS
app.use(xss());

// Protection contre les paramètres de requête pollués (HTTP Parameter Pollution)
app.use(
  hpp({
    whitelist: [
      "price",
      "ratingsAverage",
      "ratingsQuantity",
      "duration",
      "maxGroupSize",
      "difficulty",
    ],
  })
);

// Compression des réponses
app.use(compression());

// (CORS déjà configuré ci-dessus)

// Servir les fichiers statiques
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// Routes
const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const farmRoutes = require("./routes/farmRoutes");
const foodRoutes = require("./routes/foodRoutes");
const forumRoutes = require("./routes/forums");
const reviewRoutes = require("./routes/reviewRoutes");
const chatRoutes = require("./routes/chatRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const quoteRoutes = require("./routes/quoteRoutes");
const collectionRoutes = require("./routes/collectionRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const adminRoutes = require("./routes/adminRoutes");

app.use("/api/v1/users", userRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/farms", farmRoutes);
app.use("/api/v1/food", foodRoutes);
app.use("/api/v1/forums", forumRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/chat", chatRoutes);
app.use("/api/v1/services", serviceRoutes);
app.use("/api/v1/quotes", quoteRoutes);
app.use("/api/v1/collections", collectionRoutes);
app.use("/api/v1/upload", uploadRoutes);
// Public integrity summary (before admin auth middleware)
app.get("/api/v1/admin/integrity/summary", adminController.getIntegritySummary);
// Also expose a fully public path (no /admin prefix) for clients not using admin context
app.get("/api/v1/integrity/summary", adminController.getIntegritySummary);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/notifications", require("./routes/notificationRoutes"));

// Server-Sent Events (SSE) endpoint for lightweight live updates / heartbeat
app.get("/api/v1/events", (req, res) => {
  // SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  // Allow CORS for SSE
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }

  // Initial retry suggestion
  res.write("retry: 10000\n");
  // Send a welcome event
  res.write(`event: welcome\n`);
  res.write(
    `data: ${JSON.stringify({
      message: "SSE connected",
      time: new Date().toISOString(),
    })}\n\n`
  );

  // Heartbeat ping every 15s
  const interval = setInterval(() => {
    const payload = { time: new Date().toISOString() };
    res.write(`event: ping\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }, 15000);

  // Clean up on client disconnect
  req.on("close", () => {
    clearInterval(interval);
    res.end();
  });
});

// Health check
app.get("/api/v1/health", (req, res) => {
  res.json({
    status: "OK",
    message: "Backend GuinéeAvicole est opérationnel",
    timestamp: new Date().toISOString(),
    port: process.env.PORT || 5001,
  });
});

// Routes mock pour le développement sans MongoDB
if (!process.env.MONGODB_URI || process.env.NODE_ENV === "development") {
  const mockRoutes = require("./routes/mockRoutes");
  app.use("/api/v1", mockRoutes);
}

// Gestion des routes non trouvées
app.all("*", (req, res, next) => {
  next(
    new AppError(
      `Impossible de trouver ${req.originalUrl} sur ce serveur.`,
      404
    )
  );
});

// Gestionnaire d'erreurs global
app.use(globalErrorHandler);

// Configuration Socket.IO pour le chat
const { configureSocket } = require("./services/socketService");
configureSocket(io);

module.exports = { app, server, io };
