/**
 * Middleware d'authentification
 * Vérifie et valide les tokens JWT pour protéger les routes
 */

const jwt = require("jsonwebtoken");
const User = require("../models/User");
const config = require("../config");

// Middleware principal d'authentification
exports.authenticate = async (req, res, next) => {
  try {
    // Récupérer le token depuis le header Authorization
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Token d'accès requis",
      });
    }

    const token = authHeader.substring(7); // Enlever "Bearer "

    // Vérifier et décoder le token
    const decoded = jwt.verify(token, config.jwt.secret);

    // Vérifier si l'utilisateur existe toujours
    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Utilisateur non trouvé",
      });
    }

    // Vérifier si l'utilisateur est actif
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Compte désactivé",
      });
    }

    // Vérifier si le mot de passe a été changé après l'émission du token
    if (user.changedPasswordAfter(decoded.iat)) {
      return res.status(401).json({
        success: false,
        message: "Mot de passe modifié récemment. Veuillez vous reconnecter.",
      });
    }

    // Ajouter l'utilisateur à la requête
    req.user = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Token invalide",
      });
    }

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expiré",
      });
    }

    console.error("Erreur d'authentification:", error);
    res.status(500).json({
      success: false,
      message: "Erreur d'authentification",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Middleware pour vérifier les rôles
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentification requise",
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Accès non autorisé pour ce rôle",
      });
    }

    next();
  };
};

// Middleware pour vérifier si l'utilisateur est propriétaire de la ressource
exports.isOwner = (resourceModel) => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params.id;
      const userId = req.user.id;

      const resource = await resourceModel.findById(resourceId);

      if (!resource) {
        return res.status(404).json({
          success: false,
          message: "Ressource non trouvée",
        });
      }

      // Vérifier si l'utilisateur est propriétaire ou admin
      if (resource.userId.toString() !== userId && req.user.role !== "admin") {
        return res.status(403).json({
          success: false,
          message: "Accès non autorisé à cette ressource",
        });
      }

      // Ajouter la ressource à la requête pour éviter de la recharger
      req.resource = resource;
      next();
    } catch (error) {
      console.error("Erreur lors de la vérification de propriété:", error);
      res.status(500).json({
        success: false,
        message: "Erreur lors de la vérification des permissions",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  };
};

// Middleware pour vérifier les permissions de ferme
exports.checkFarmAccess = async (req, res, next) => {
  try {
    const farmId = req.params.farmId || req.body.farmId;
    const userId = req.user.id;

    if (!farmId) {
      return res.status(400).json({
        success: false,
        message: "ID de ferme requis",
      });
    }

    // Si l'utilisateur est admin, il a accès à tout
    if (req.user.role === "admin") {
      return next();
    }

    // Si l'utilisateur est producteur, vérifier qu'il accède à sa propre ferme
    if (req.user.role === "producteur") {
      // Ici on pourrait vérifier dans un modèle Farm si l'utilisateur est propriétaire
      // Pour l'instant, on suppose que l'utilisateur ne peut accéder qu'à ses propres données
      return next();
    }

    // Les clients peuvent voir les fermes publiques
    next();
  } catch (error) {
    console.error("Erreur lors de la vérification d'accès à la ferme:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la vérification des permissions",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Middleware pour vérifier les permissions de produit
exports.checkProductAccess = async (req, res, next) => {
  try {
    const productId = req.params.id || req.body.productId;
    const userId = req.user.id;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: "ID de produit requis",
      });
    }

    // Si l'utilisateur est admin, il a accès à tout
    if (req.user.role === "admin") {
      return next();
    }

    // Si l'utilisateur est producteur, vérifier qu'il accède à ses propres produits
    if (req.user.role === "producteur") {
      // Ici on pourrait vérifier dans un modèle Product si l'utilisateur est propriétaire
      // Pour l'instant, on suppose que l'utilisateur ne peut accéder qu'à ses propres données
      return next();
    }

    // Les clients peuvent voir les produits publics
    next();
  } catch (error) {
    console.error("Erreur lors de la vérification d'accès au produit:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la vérification des permissions",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Alias pour compatibilité avec d'autres parties du code
exports.protect = exports.authenticate;
exports.restrictTo = exports.authorize;
