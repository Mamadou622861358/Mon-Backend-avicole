const { body, query, param } = require('express-validator');

// Validation pour créer un devis
const validateCreateQuote = [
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
    .withMessage('Budget maximum invalide'),
  body('projectDetails.location.city')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Nom de ville invalide'),
  body('projectDetails.location.region')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Nom de région invalide')
];

// Validation pour mettre à jour le statut d'un devis
const validateUpdateQuoteStatus = [
  body('status')
    .isIn(['pending', 'in_review', 'quoted', 'accepted', 'rejected', 'expired'])
    .withMessage('Statut invalide')
];

// Validation pour générer un devis
const validateGenerateQuote = [
  body('provider')
    .isMongoId()
    .withMessage('ID fournisseur invalide'),
  body('totalAmount')
    .isNumeric()
    .withMessage('Montant total requis'),
  body('breakdown')
    .isArray({ min: 1 })
    .withMessage('Détail des coûts requis'),
  body('breakdown.*.item')
    .isLength({ min: 1, max: 200 })
    .withMessage('Nom d\'article requis'),
  body('breakdown.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantité invalide'),
  body('breakdown.*.unitPrice')
    .isNumeric()
    .withMessage('Prix unitaire invalide'),
  body('validUntil')
    .isISO8601()
    .withMessage('Date de validité invalide'),
  body('deliveryTime')
    .isLength({ min: 1, max: 200 })
    .withMessage('Délai de livraison requis')
];

// Validation pour ajouter une communication
const validateAddCommunication = [
  body('message')
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message requis (1-1000 caractères)'),
  body('to')
    .isMongoId()
    .withMessage('Destinataire invalide')
];

// Validation pour créer un projet industriel
const validateCreateProject = [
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
    .withMessage('Prix de base requis'),
  body('specifications.capacity.value')
    .optional()
    .isNumeric()
    .withMessage('Valeur de capacité invalide'),
  body('timeline.totalDuration')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Durée totale invalide')
];

// Validation pour calculer le ROI
const validateCalculateROI = [
  body('capacity')
    .isNumeric()
    .withMessage('Capacité requise'),
  body('productionType')
    .isIn(['pondeuses', 'chair', 'reproducteurs'])
    .withMessage('Type de production invalide'),
  body('region')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Région invalide'),
  body('experienceLevel')
    .optional()
    .isIn(['debutant', 'intermediaire', 'expert'])
    .withMessage('Niveau d\'expérience invalide')
];

// Validation pour les paramètres de requête
const validateQueryParams = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Numéro de page invalide'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limite invalide (1-100)'),
  query('status')
    .optional()
    .isIn(['pending', 'in_review', 'quoted', 'accepted', 'rejected', 'expired', 'available', 'limited', 'custom_only', 'discontinued'])
    .withMessage('Statut invalide'),
  query('serviceType')
    .optional()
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
  query('category')
    .optional()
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
  query('minPrice')
    .optional()
    .isNumeric()
    .withMessage('Prix minimum invalide'),
  query('maxPrice')
    .optional()
    .isNumeric()
    .withMessage('Prix maximum invalide'),
  query('search')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Terme de recherche invalide'),
  query('featured')
    .optional()
    .isBoolean()
    .withMessage('Paramètre featured invalide')
];

// Validation pour les IDs MongoDB
const validateMongoId = [
  param('id')
    .isMongoId()
    .withMessage('ID invalide')
];

module.exports = {
  validateCreateQuote,
  validateUpdateQuoteStatus,
  validateGenerateQuote,
  validateAddCommunication,
  validateCreateProject,
  validateCalculateROI,
  validateQueryParams,
  validateMongoId
};
