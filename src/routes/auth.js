/**
 * Routes d'authentification
 * Gère l'inscription, la connexion, le rafraîchissement des tokens et la déconnexion
 */

const express = require("express");
const { body, validationResult } = require("express-validator");
const authController = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { single } = require("../middleware/upload");

const router = express.Router();

// Middleware pour gérer les erreurs de validation
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Données invalides",
      errors: errors.array().map((error) => ({
        field: error.param,
        message: error.msg,
      })),
    });
  }
  next();
};

// Validation pour l'inscription
const registerValidation = [
  body("nom").trim().notEmpty().withMessage("Le nom est requis"),
  body("prenom").trim().notEmpty().withMessage("Le prénom est requis"),
  body("email")
    .isEmail()
    .normalizeEmail()
    .withMessage("Format d'email invalide"),
  body("telephone").trim().notEmpty().withMessage("Le numéro de téléphone est requis"),
  body("adresse").trim().notEmpty().withMessage("L'adresse est requise"),
  body("password")
    .isLength({ min: 8 })
    .withMessage("Le mot de passe doit contenir au moins 8 caractères")
    .matches(/[0-9]/)
    .withMessage("Le mot de passe doit contenir au moins un chiffre")
    .matches(/[a-z]/)
    .withMessage("Le mot de passe doit contenir au moins une minuscule")
    .matches(/[A-Z]/)
    .withMessage("Le mot de passe doit contenir au moins une majuscule"),
  body("role")
    .optional()
    .isIn(["admin", "eleveur", "client"])
    .withMessage("Rôle invalide"),
];

// Validation pour la connexion
const loginValidation = [
  body("email")
    .isEmail()
    .normalizeEmail()
    .withMessage("Format d'email invalide"),
  body("password")
    .notEmpty()
    .withMessage("Le mot de passe est requis"),
];

// Route d'inscription
router.post(
  "/register",
  single("photo"),
  registerValidation,
  handleValidationErrors,
  authController.register
);

// Route de connexion
router.post(
  "/login",
  loginValidation,
  handleValidationErrors,
  authController.login
);

// Route de rafraîchissement du token
router.post("/refresh-token", authController.refreshToken);

// Route de déconnexion
router.post("/logout", authenticate, authController.logout);

// Route de vérification de l'état d'authentification
router.get("/me", authenticate, authController.getProfile);

module.exports = router;
