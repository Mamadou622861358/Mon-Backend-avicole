const express = require('express');
const multer = require('multer');
const { body } = require('express-validator');
const productController = require('../controllers/productController');
const { authenticate } = require('../middleware/auth');
const { isAdmin, isAdminOrFarmer } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validate');

const router = express.Router();

// Configuration de Multer pour l'upload des images
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'backend/uploads/products');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = file.originalname.split('.').pop().toLowerCase();
    cb(null, `product-${uniqueSuffix}.${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Type de fichier non pris en charge. Utilisez JPEG, PNG ou WebP'), false);
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10 // Maximum 10 fichiers par requête
  },
  fileFilter
});

// Middleware de gestion d'erreur pour Multer
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        success: false,
        message: 'Le fichier est trop volumineux. Maximum 10MB par fichier' 
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ 
        success: false,
        message: 'Trop de fichiers. Maximum 10 fichiers par requête' 
      });
    }
    return res.status(400).json({ 
      success: false,
      message: 'Erreur lors du téléchargement des fichiers' 
    });
  }
  
  if (err) {
    return res.status(400).json({ 
      success: false,
      message: err.message 
    });
  }
  
  next();
};

// Validation des données
const validateProduct = [
  body('name')
    .trim()
    .notEmpty().withMessage('Le nom du produit est requis')
    .isLength({ min: 3, max: 100 }).withMessage('Le nom doit contenir entre 3 et 100 caractères'),
  
  body('description')
    .trim()
    .notEmpty().withMessage('La description est requise')
    .isLength({ min: 10, max: 10000 }).withMessage('La description doit contenir entre 10 et 10000 caractères'),
  
  body('category')
    .notEmpty().withMessage('La catégorie est requise')
    .isMongoId().withMessage('ID de catégorie invalide'),
  
  body('basePrice')
    .optional({ checkFalsy: true })
    .isFloat({ min: 0 }).withMessage('Le prix doit être un nombre positif'),
  
  body('compareAtPrice')
    .optional({ checkFalsy: true })
    .isFloat({ min: 0 }).withMessage('Le prix de comparaison doit être un nombre positif'),
  
  body('costPerItem')
    .optional({ checkFalsy: true })
    .isFloat({ min: 0 }).withMessage('Le coût par article doit être un nombre positif'),
  
  body('taxCategory')
    .optional()
    .isIn(['standard', 'reduced', 'zero', 'exempt']).withMessage('Catégorie de taxe non valide'),
  
  body('status')
    .optional()
    .isIn(['draft', 'active', 'archived', 'out_of_stock']).withMessage('Statut de produit non valide'),
  
  body('tags')
    .optional()
    .isArray().withMessage('Les tags doivent être un tableau'),
  
  body('tags.*')
    .isString().withMessage('Chaque tag doit être une chaîne de caractères')
    .isLength({ max: 30 }).withMessage('Chaque tag ne peut pas dépasser 30 caractères'),
  
  body('variants')
    .optional()
    .isArray().withMessage('Les variantes doivent être un tableau'),
  
  body('variants.*.sku')
    .if(body('variants').isArray())
    .notEmpty().withMessage('Le SKU est requis pour chaque variante')
    .isString().withMessage('Le SKU doit être une chaîne de caractères'),
  
  body('variants.*.price')
    .if(body('variants').isArray())
    .isFloat({ min: 0 }).withMessage('Le prix de la variante doit être un nombre positif')
];

// Routes publiques
router.get('/', productController.getProducts);
router.get('/:id', productController.getProduct);

// Routes protégées (authentification requise)
router.use(authenticate);

// Routes pour les administrateurs et les fermiers
router.post(
  '/', 
  isAdminOrFarmer,
  upload.array('images', 10), 
  handleMulterError,
  validateProduct,
  validate,
  productController.createProduct
);

router.put(
  '/:id',
  isAdminOrFarmer,
  upload.array('images', 10),
  handleMulterError,
  validateProduct,
  validate,
  productController.updateProduct
);

router.delete('/:id', isAdminOrFarmer, productController.deleteProduct);

// Gestion des variantes de produit
router.post(
  '/:id/variants',
  isAdminOrFarmer,
  [
    body('action')
      .isIn(['add', 'update', 'remove'])
      .withMessage('Action non valide. Utilisez "add", "update" ou "remove"'),
    body('variant')
      .if(body('action').isIn(['add', 'update']))
      .isObject()
      .withMessage('La variante est requise pour les actions add et update'),
    body('variant._id')
      .if(body('action').isIn(['update', 'remove']))
      .notEmpty()
      .withMessage('L\'ID de la variante est requis pour les actions update et remove')
  ],
  validate,
  productController.manageProductVariants
);

// Mise à jour du statut du produit
router.patch(
  '/:id/status',
  isAdminOrFarmer,
  [
    body('status')
      .notEmpty()
      .withMessage('Le statut est requis')
      .isIn(['draft', 'active', 'archived', 'out_of_stock'])
      .withMessage('Statut de produit non valide')
  ],
  validate,
  productController.updateProductStatus
);

// Gestion de l'inventaire
router.patch(
  '/:id/inventory',
  isAdminOrFarmer,
  [
    body('action')
      .isIn(['add', 'remove', 'set'])
      .withMessage('Action non valide. Utilisez "add", "remove" ou "set"'),
    body('quantity')
      .isInt({ min: 0 })
      .withMessage('La quantité doit être un nombre entier positif'),
    body('variantId')
      .optional()
      .isString()
      .withMessage('L\'ID de la variante doit être une chaîne de caractères')
  ],
  validate,
  productController.updateInventory
);

// Routes publiques
router.get('/:id/reviews', productController.getProductReviews);

// Routes réservées aux administrateurs uniquement
router.delete('/:id/permanent', isAdmin, productController.permanentDeleteProduct);

module.exports = router;