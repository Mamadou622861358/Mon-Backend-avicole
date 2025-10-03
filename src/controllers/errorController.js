const AppError = require("../utils/appError");

/**
 * Envoie une réponse d'erreur en mode développement
 */
const sendErrorDev = (err, req, res) => {
  // API
  if (req.originalUrl.startsWith("/api")) {
    return res.status(err.statusCode).json({
      status: err.status,
      error: err,
      message: err.message,
      stack: err.stack,
    });
  }

  // Rendu du site web
  console.error("ERROR 💥", err);
  return res.status(err.statusCode).render("error", {
    title: "Quelque chose a mal tourné !",
    msg: err.message,
  });
};

/**
 * Envoie une réponse d'erreur en mode production
 */
const sendErrorProd = (err, req, res) => {
  // API
  if (req.originalUrl.startsWith("/api")) {
    // Erreurs opérationnelles, de confiance : envoyer le message au client
    if (err.isOperational) {
      return res.status(err.statusCode).json({
        status: err.status,
        message: err.message,
      });
    }

    // Erreurs de programmation ou inconnues : ne pas fuiter les détails
    console.error("ERROR 💥", err);
    return res.status(500).json({
      status: "error",
      message: "Quelque chose a très mal tourné !",
    });
  }

  // Rendu du site web
  if (err.isOperational) {
    return res.status(err.statusCode).render("error", {
      title: "Quelque chose a mal tourné !",
      msg: err.message,
    });
  }

  // Erreurs de programmation ou inconnues : ne pas fuiter les détails
  console.error("ERROR 💥", err);
  return res.status(err.statusCode).render("error", {
    title: "Quelque chose a mal tourné !",
    msg: "Veuillez réessayer plus tard.",
  });
};

/**
 * Gestionnaire d'erreurs global
 */
module.exports = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";

  if (process.env.NODE_ENV === "development") {
    sendErrorDev(err, req, res);
  } else if (process.env.NODE_ENV === "production") {
    let error = { ...err };
    error.message = err.message;

    if (error.name === "CastError") error = handleCastErrorDB(error);
    if (error.code === 11000) error = handleDuplicateFieldsDB(error);
    if (error.name === "ValidationError")
      error = handleValidationErrorDB(error);
    if (error.name === "JsonWebTokenError") error = handleJWTError();
    if (error.name === "TokenExpiredError") error = handleJWTExpiredError();

    sendErrorProd(error, req, res);
  }
};

// Gestion des erreurs spécifiques à la base de données

const handleCastErrorDB = (err) => {
  const message = `Valeur invalide ${err.path}: ${err.value}.`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = (err) => {
  const value = err.errmsg.match(/(["'])(\\?.)*?\1/)[0];
  const message = `Valeur en double : ${value}. Veuillez utiliser une autre valeur !`;
  return new AppError(message, 400);
};

const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors).map((el) => el.message);
  const message = `Données d'entrée non valides. ${errors.join(". ")}`;
  return new AppError(message, 400);
};

// Gestion des erreurs JWT

const handleJWTError = () =>
  new AppError("Jeton invalide. Veuillez vous reconnecter !", 401);

const handleJWTExpiredError = () =>
  new AppError("Votre jeton a expiré ! Veuillez vous reconnecter.", 401);
