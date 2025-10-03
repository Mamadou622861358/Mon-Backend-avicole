const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { body } = require('express-validator');

const serviceController = require('../controllers/serviceController');
const { protect, restrictTo } = require('../middleware/auth');

// Configuration multer pour les fichiers de devis
const quoteStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/quotes/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Configuration multer pour les projets industriels
const projectStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/projects/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadQuote = multer({
  storage: quoteStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10
  },
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|xls|xlsx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Type de fichier non autorisé'));
    }
  }
});

const uploadProject = multer({
  storage: projectStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 20
  },
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|mp4|mov/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Type de fichier non autorisé'));
    }
  }
});

// Validations pour les devis
const validateQuote = [
  body('serviceType')
    .isIn([
      'equipement_pondeuses',
      'equipement_chair', 
      'equipement_reproducteurs',
      'abattoir',
      'couvoir',
      'fabrication_aliments',
      'consultation',
      'formation',
      'autre'
    ])
    .withMessage('Type de service invalide'),
  body('projectDetails.title')
    .isLength({ min: 5, max: 200 })
    .withMessage('Le titre doit contenir entre 5 et 200 caractères'),
  body('projectDetails.description')
    .isLength({ min: 20, max: 2000 })
    .withMessage('La description doit contenir entre 20 et 2000 caractères'),
  body('projectDetails.capacity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('La capacité doit être un nombre positif'),
  body('projectDetails.budget.min')
    .optional()
    .isNumeric()
    .withMessage('Budget minimum invalide'),
  body('projectDetails.budget.max')
    .optional()
    .isNumeric()
    .withMessage('Budget maximum invalide')
];

// Validations pour les projets industriels
const validateProject = [
  body('name')
    .isLength({ min: 5, max: 200 })
    .withMessage('Le nom doit contenir entre 5 et 200 caractères'),
  body('description')
    .isLength({ min: 50, max: 3000 })
    .withMessage('La description doit contenir entre 50 et 3000 caractères'),
  body('category')
    .isIn([
      'ferme_complete',
      'equipement_pondeuses',
      'equipement_chair',
      'equipement_reproducteurs', 
      'abattoir_moderne',
      'couvoir_industriel',
      'usine_aliments',
      'laboratoire',
      'autre'
    ])
    .withMessage('Catégorie invalide'),
  body('pricing.basePrice')
    .isNumeric()
    .withMessage('Prix de base requis')
];

// Routes pour les devis
/**
 * @route POST /api/services/quotes
 * @desc Créer une demande de devis
 * @access Privé
 */
router.post('/quotes', 
  protect, 
  uploadQuote.array('attachments', 10), 
  validateQuote, 
  serviceController.createQuote
);

/**
 * @route GET /api/services/quotes
 * @desc Obtenir les devis (client: ses devis, admin: tous)
 * @access Privé
 */
router.get('/quotes', protect, serviceController.getQuotes);

/**
 * @route GET /api/services/quotes/:id
 * @desc Obtenir un devis spécifique
 * @access Privé
 */
router.get('/quotes/:id', protect, serviceController.getQuote);

/**
 * @route PUT /api/services/quotes/:id/status
 * @desc Mettre à jour le statut d'un devis
 * @access Privé - Admin uniquement
 */
router.put('/quotes/:id/status', 
  protect, 
  restrictTo('admin'),
  [body('status').isIn(['pending', 'in_review', 'quoted', 'accepted', 'rejected', 'expired'])],
  serviceController.updateQuoteStatus
);

/**
 * @route POST /api/services/quotes/:id/generate
 * @desc Générer un devis (réponse du fournisseur)
 * @access Privé - Admin uniquement
 */
router.post('/quotes/:id/generate', 
  protect, 
  restrictTo('admin'),
  serviceController.generateQuote
);

/**
 * @route POST /api/services/quotes/:id/communications
 * @desc Ajouter une communication à un devis
 * @access Privé
 */
router.post('/quotes/:id/communications', 
  protect,
  uploadQuote.array('attachments', 5),
  [
    body('message').isLength({ min: 1, max: 1000 }).withMessage('Message requis'),
    body('to').isMongoId().withMessage('Destinataire invalide')
  ],
  serviceController.addCommunication
);

// Routes pour les projets industriels
/**
 * @route GET /api/services/industrial-projects
 * @desc Obtenir tous les projets industriels
 * @access Public
 */
router.get('/industrial-projects', serviceController.getIndustrialProjects);

/**
 * @route GET /api/services/industrial-projects/:id
 * @desc Obtenir un projet industriel spécifique
 * @access Public
 */
router.get('/industrial-projects/:id', serviceController.getIndustrialProject);

/**
 * @route POST /api/services/industrial-projects
 * @desc Créer un projet industriel
 * @access Privé - Admin uniquement
 */
router.post('/industrial-projects', 
  protect, 
  restrictTo('admin'),
  uploadProject.array('images', 20),
  validateProject,
  serviceController.createIndustrialProject
);

/**
 * @route POST /api/services/industrial-projects/:id/calculate-roi
 * @desc Calculer le ROI pour un projet
 * @access Public
 */
router.post('/industrial-projects/:id/calculate-roi', 
  [
    body('capacity').isNumeric().withMessage('Capacité requise'),
    body('productionType').isIn(['pondeuses', 'chair', 'reproducteurs']).withMessage('Type de production invalide')
  ],
  serviceController.calculateROI
);

/**
 * @route GET /api/services/stats
 * @desc Obtenir les statistiques des services
 * @access Privé - Admin uniquement
 */
router.get('/stats', protect, restrictTo('admin'), serviceController.getServiceStats);

module.exports = router;
