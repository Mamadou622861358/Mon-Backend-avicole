const { body, param, query } = require('express-validator');
const mongoose = require('mongoose');

// Validation pour ObjectId MongoDB
const validateObjectId = [
  param('id').custom((value) => {
    if (!mongoose.Types.ObjectId.isValid(value)) {
      throw new Error('ID invalide');
    }
    return true;
  })
];

// Validation pour créer un utilisateur
const validateCreateUser = [
  body('email')
    .isEmail()
    .withMessage('Email invalide')
    .normalizeEmail(),

  body().custom((_, { req }) => {
    const p = req.body?.password || req.body?.motDePasse || req.body?.motdepasse || req.body?.pwd || req.body?.pass;
    if (!p || typeof p !== 'string' || p.length < 8) {
      throw new Error('Le mot de passe doit contenir au moins 8 caractères');
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(p)) {
      throw new Error('Le mot de passe doit contenir au moins une minuscule, une majuscule et un chiffre');
    }
    return true;
  }),

  body('role')
    .optional()
    .custom((val) => {
      if (typeof val !== 'string') return false;
      const v = val.toLowerCase();
      return ['client', 'producteur', 'admin'].includes(v);
    })
    .withMessage('Rôle invalide'),

  body('phone')
    .optional()
    .custom((val) => {
      if (!val) return true;
      const re = /^[+]?\d[\d\s\-()]{7,19}$/; // accepte +224..., espaces, tirets, ()
      return re.test(String(val));
    })
    .withMessage('Numéro de téléphone invalide')
];

// Validation pour mettre à jour un utilisateur
const validateUpdateUser = [
  body('name')
    .optional()
    .isLength({ min: 2, max: 50 })
    .withMessage('Le nom doit contenir entre 2 et 50 caractères'),
  
  body('email')
    .optional()
    .isEmail()
    .withMessage('Email invalide')
    .normalizeEmail(),
  
  body('role')
    .optional()
    .isIn(['client', 'producteur', 'admin'])
    .withMessage('Rôle invalide'),
  
  body('phone')
    .optional()
    .isMobilePhone('any')
    .withMessage('Numéro de téléphone invalide'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive doit être un booléen'),
  
  body('isVerified')
    .optional()
    .isBoolean()
    .withMessage('isVerified doit être un booléen')
];

// Validation pour créer un produit
const validateCreateProduct = [
  body('name')
    .notEmpty()
    .withMessage('Le nom du produit est requis')
    .isLength({ min: 2, max: 100 })
    .withMessage('Le nom doit contenir entre 2 et 100 caractères'),
  
  body('description')
    .notEmpty()
    .withMessage('La description est requise')
    .isLength({ min: 10, max: 1000 })
    .withMessage('La description doit contenir entre 10 et 1000 caractères'),
  
  body('category')
    .notEmpty()
    .withMessage('La catégorie est requise')
    .custom((val) => {
      if (!val) return false;
      if (typeof val === 'string' && val.trim().length > 0) return true;
      return mongoose.Types.ObjectId.isValid(val);
    })
    .withMessage('Catégorie invalide'),
  
  body('price')
    .isNumeric()
    .withMessage('Le prix doit être un nombre')
    .isFloat({ min: 0 })
    .withMessage('Le prix ne peut pas être négatif'),
  
  body('stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Le stock doit être un nombre entier positif'),
  
  body('unit')
    .optional()
    .isIn(['piece', 'kg', 'litre', 'boite', 'sac'])
    .withMessage('Unité invalide')
];

// Validation pour mettre à jour un produit
const validateUpdateProduct = [
  body('name')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Le nom doit contenir entre 2 et 100 caractères'),
  
  body('description')
    .optional()
    .isLength({ min: 10, max: 1000 })
    .withMessage('La description doit contenir entre 10 et 1000 caractères'),
  
  body('category')
    .optional()
    .custom((val) => {
      if (!val) return true;
      if (typeof val === 'string' && val.trim().length > 0) return true;
      return mongoose.Types.ObjectId.isValid(val);
    })
    .withMessage('Catégorie invalide'),
  
  body('price')
    .optional()
    .isNumeric()
    .withMessage('Le prix doit être un nombre')
    .isFloat({ min: 0 })
    .withMessage('Le prix ne peut pas être négatif'),
  
  body('stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Le stock doit être un nombre entier positif'),
  
  body('unit')
    .optional()
    .isIn(['piece', 'kg', 'litre', 'boite', 'sac'])
    .withMessage('Unité invalide'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive doit être un booléen')
];

// Validation pour modérer un produit
const validateModerateProduct = [
  body('status')
    .notEmpty()
    .withMessage('Le statut est requis')
    .isIn(['pending', 'approved', 'rejected'])
    .withMessage('Statut invalide'),
  
  body('reason')
    .optional()
    .isLength({ min: 5, max: 500 })
    .withMessage('La raison doit contenir entre 5 et 500 caractères')
];

// Validation pour mettre à jour le statut d'une commande
const validateUpdateOrderStatus = [
  body('status')
    .notEmpty()
    .withMessage('Le statut est requis')
    .isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'])
    .withMessage('Statut de commande invalide'),
  
  body('notes')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Les notes ne peuvent pas dépasser 500 caractères')
];

// Validation pour annuler une commande
const validateCancelOrder = [
  body('reason')
    .notEmpty()
    .withMessage('La raison d\'annulation est requise')
    .isLength({ min: 5, max: 500 })
    .withMessage('La raison doit contenir entre 5 et 500 caractères')
];

// Validation pour modérer une ferme
const validateModerateFarm = [
  body('isVerified')
    .notEmpty()
    .withMessage('Le statut de vérification est requis')
    .isBoolean()
    .withMessage('isVerified doit être un booléen'),
  
  body('reason')
    .optional()
    .isLength({ min: 5, max: 500 })
    .withMessage('La raison doit contenir entre 5 et 500 caractères')
];

// Validation pour modérer un avis
const validateModerateReview = [
  body('status')
    .notEmpty()
    .withMessage('Le statut est requis')
    .isIn(['pending', 'approved', 'rejected'])
    .withMessage('Statut d\'avis invalide'),
  
  body('reason')
    .optional()
    .isLength({ min: 5, max: 500 })
    .withMessage('La raison doit contenir entre 5 et 500 caractères')
];

// Validation pour assigner un devis
const validateAssignQuote = [
  body('assignedTo')
    .notEmpty()
    .withMessage('L\'assignation est requise')
    .custom((value) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        throw new Error('ID d\'utilisateur invalide');
      }
      return true;
    })
];

// Validation pour notification broadcast
const validateBroadcastNotification = [
  body('title')
    .notEmpty()
    .withMessage('Le titre est requis')
    .isLength({ min: 5, max: 100 })
    .withMessage('Le titre doit contenir entre 5 et 100 caractères'),
  
  body('message')
    .notEmpty()
    .withMessage('Le message est requis')
    .isLength({ min: 10, max: 500 })
    .withMessage('Le message doit contenir entre 10 et 500 caractères'),
  
  body('type')
    .optional()
    .isIn(['info', 'warning', 'error', 'success'])
    .withMessage('Type de notification invalide'),
  
  body('targetRole')
    .optional()
    .isIn(['client', 'producteur', 'admin'])
    .withMessage('Rôle cible invalide')
];

// Validation pour configuration système
const validateSystemConfig = [
  body('siteName')
    .optional()
    .isLength({ min: 2, max: 50 })
    .withMessage('Le nom du site doit contenir entre 2 et 50 caractères'),
  
  body('currency')
    .optional()
    .isIn(['GNF', 'USD', 'EUR'])
    .withMessage('Devise invalide'),
  
  body('taxRate')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Le taux de taxe doit être entre 0 et 1'),
  
  body('maintenanceMode')
    .optional()
    .isBoolean()
    .withMessage('maintenanceMode doit être un booléen'),
  
  body('registrationEnabled')
    .optional()
    .isBoolean()
    .withMessage('registrationEnabled doit être un booléen')
];

// Validation pour les paramètres de requête communs
const validateQueryParams = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('La page doit être un nombre entier positif'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('La limite doit être entre 1 et 100'),
  
  query('sort')
    .optional()
    .isString()
    .withMessage('Le tri doit être une chaîne de caractères'),
  
  query('fields')
    .optional()
    .isString()
    .withMessage('Les champs doivent être une chaîne de caractères')
];

// Validation pour les filtres de date
const validateDateFilters = [
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Date de début invalide'),
  
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('Date de fin invalide')
    .custom((value, { req }) => {
      if (req.query.startDate && new Date(value) < new Date(req.query.startDate)) {
        throw new Error('La date de fin doit être postérieure à la date de début');
      }
      return true;
    })
];

// Validation pour les rapports
const validateReportParams = [
  ...validateDateFilters,
  query('groupBy')
    .optional()
    .isIn(['day', 'week', 'month', 'year'])
    .withMessage('Groupement invalide')
];

// Middleware pour gérer les erreurs de validation
const handleValidationErrors = (req, res, next) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => ({
      field: error.param,
      message: error.msg,
      value: error.value
    }));
    
    return res.status(400).json({
      status: 'error',
      message: 'Données de validation invalides',
      errors: errorMessages
    });
  }
  
  next();
};

module.exports = {
  validateObjectId,
  validateCreateUser,
  validateUpdateUser,
  validateCreateProduct,
  validateUpdateProduct,
  validateModerateProduct,
  validateUpdateOrderStatus,
  validateCancelOrder,
  validateModerateFarm,
  validateModerateReview,
  validateAssignQuote,
  validateBroadcastNotification,
  validateSystemConfig,
  validateQueryParams,
  validateDateFilters,
  validateReportParams,
  handleValidationErrors
};
