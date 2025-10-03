const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const auth = require('../middleware/auth');
const foodController = require('../controllers/foodController');
const { checkUserRole } = require('../middleware/permissions');

// Middleware pour vérifier les rôles autorisés
const allowedRoles = ['admin', 'farmer', 'producteur'];

// Routes pour les ingrédients
router.post(
  '/ingredients',
  [
    auth.authenticate,
    checkUserRole(allowedRoles),
    [
      check('name', 'Le nom est requis').not().isEmpty(),
      check('unit', 'L\'unité de mesure est requise').isIn(['kg', 'g', 'mg', 'L', 'mL', 'unité']),
      check('stockQuantity', 'La quantité en stock est requise').isFloat({ min: 0 }),
      check('minStockLevel', 'Le stock minimum est requis').isFloat({ min: 0 })
    ]
  ],
  foodController.createIngredient
);

router.put(
  '/ingredients/:id',
  [
    auth.authenticate,
    checkUserRole(allowedRoles),
    [
      check('unit', 'Unité de mesure non valide').optional().isIn(['kg', 'g', 'mg', 'L', 'mL', 'unité']),
      check('stockQuantity', 'La quantité ne peut pas être négative').optional().isFloat({ min: 0 }),
      check('minStockLevel', 'Le stock minimum ne peut pas être négatif').optional().isFloat({ min: 0 })
    ]
  ],
  foodController.updateIngredient
);

router.delete(
  '/ingredients/:id',
  [auth.authenticate, checkUserRole(['admin'])],
  foodController.deleteIngredient
);

// Routes pour les formules alimentaires
router.post(
  '/formulas',
  [
    auth.authenticate,
    checkUserRole(allowedRoles),
    [
      check('name', 'Le nom est requis').not().isEmpty(),
      check('poultryType', 'Type de volaille invalide').isIn(['poulet_de_chair', 'poule_pondeuse', 'dinde', 'caille', 'autre']),
      check('growthStage', 'Stade de croissance invalide').isIn(['demarrage', 'croissance', 'finition', 'ponte', 'tous_stades']),
      check('ingredients', 'Au moins un ingrédient est requis').isArray({ min: 1 }),
      check('ingredients.*.ingredient', 'ID d\'ingrédient invalide').isMongoId(),
      check('ingredients.*.percentage', 'Pourcentage invalide').isFloat({ min: 0.1, max: 100 })
    ]
  ],
  foodController.createFeedFormula
);

router.put(
  '/formulas/:id',
  [
    auth.authenticate,
    checkUserRole(allowedRoles),
    [
      check('poultryType', 'Type de volaille invalide').optional().isIn(['poulet_de_chair', 'poule_pondeuse', 'dinde', 'caille', 'autre']),
      check('growthStage', 'Stade de croissance invalide').optional().isIn(['demarrage', 'croissance', 'finition', 'ponte', 'tous_stades']),
      check('ingredients', 'Les ingrédients doivent être un tableau').optional().isArray(),
      check('ingredients.*.ingredient', 'ID d\'ingrédient invalide').if(check('ingredients').exists()).isMongoId(),
      check('ingredients.*.percentage', 'Pourcentage invalide').if(check('ingredients').exists()).isFloat({ min: 0.1, max: 100 })
    ]
  ],
  foodController.updateFeedFormula
);

// Routes pour les enregistrements d'alimentation
router.post(
  '/feeding',
  [
    auth.authenticate,
    checkUserRole(allowedRoles),
    [
      check('farm', 'ID de ferme invalide').isMongoId(),
      check('poultryBatch', 'ID de lot de volailles invalide').isMongoId(),
      check('feedFormula', 'ID de formule alimentaire invalide').isMongoId(),
      check('quantity', 'Quantité invalide').isFloat({ min: 0.1 }),
      check('unit', 'Unité de mesure invalide').isIn(['kg', 'g', 'L', 'mL']),
      check('date', 'Date invalide').optional().isISO8601()
    ]
  ],
  foodController.recordFeeding
);

// Routes pour l'enregistrement de la consommation d'eau
router.post(
  '/water',
  [
    auth.authenticate,
    checkUserRole(allowedRoles),
    [
      check('farm', 'ID de ferme invalide').isMongoId(),
      check('poultryBatch', 'ID de lot de volailles invalide').isMongoId(),
      check('quantity', 'Quantité invalide').isFloat({ min: 0.1 }),
      check('unit', 'Unité de mesure invalide').optional().isIn(['L', 'mL']),
      check('date', 'Date invalide').optional().isISO8601()
    ]
  ],
  foodController.recordWaterConsumption
);

// Routes de consultation (lecture seule pour les utilisateurs authentifiés)
router.get(
  '/ingredients',
  [auth.authenticate],
  foodController.getIngredients
);

router.get(
  '/ingredients/:id',
  [auth.authenticate],
  foodController.getIngredientById
);

router.get(
  '/formulas',
  [auth.authenticate],
  foodController.getFeedFormulas
);

router.get(
  '/formulas/:id',
  [auth.authenticate],
  foodController.getFeedFormulaById
);

router.get(
  '/feeding',
  [auth.authenticate],
  foodController.getFeedingRecords
);

router.get(
  '/water',
  [auth.authenticate],
  foodController.getWaterConsumptionRecords
);

module.exports = router;
