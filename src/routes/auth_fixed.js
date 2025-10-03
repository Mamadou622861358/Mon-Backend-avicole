/**
 * Routes d'authentification
 * Gère l'inscription, la connexion, le rafraîchissement des tokens et la déconnexion
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');

const router = express.Router();

// Middleware pour gérer les erreurs de validation
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Données invalides',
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
  body('nom').trim().notEmpty().withMessage('Le nom est requis'),
  body('prenom').trim().notEmpty().withMessage('Le prénom est requis'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage("Format d'email invalide"),
  body('telephone').trim().notEmpty().withMessage('Le numéro de téléphone est requis'),
  body('adresse').trim().notEmpty().withMessage("L'adresse est requise"),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Le mot de passe doit contenir au moins 8 caractères')
];

// Routes d'authentification
router.post(
  '/register',
  uploadPhoto.single('photo'),
  registerValidation,
  handleValidationErrors,
  authController.register
);

// Route de connexion avec validation personnalisée
router.post(
  '/login',
  (req, res, next) => {
    // Vérifier le Content-Type
    if (req.headers['content-type'] !== 'application/json') {
      return res.status(400).json({ 
        success: false, 
        message: 'Content-Type doit être application/json' 
      });
    }
    next();
  },
  authController.login
);

// Routes protégées
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authenticate, authController.logout);
router.get('/profile', authenticate, authController.getProfile);
router.put('/profile', authenticate, authController.updateProfile);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

module.exports = router;
