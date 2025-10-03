const express = require('express');
const router = express.Router();
const { check, validationResult } = require('express-validator');
const orderController = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');

// Middleware de validation personnalisé
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Middleware pour valider les données de commande
const validateOrder = [
  check('items').isArray({ min: 1 }).withMessage('Le panier ne peut pas être vide'),
  check('items.*.productId').isMongoId().withMessage('ID de produit invalide'),
  check('items.*.quantity').isInt({ min: 1 }).withMessage('La quantité doit être un nombre positif'),
  check('paymentMethod').isIn(['cod', 'om', 'mobile_money', 'bank_transfer']).withMessage('Méthode de paiement invalide'),
  check('shippingAddress').optional().isObject().withMessage('Adresse de livraison invalide'),
  check('billingAddress').optional().isObject().withMessage('Adresse de facturation invalide'),
  check('notes').optional().trim().escape()
];

// Routes protégées (nécessite une authentification)
router.use(protect);

// @route   POST /api/orders
// @desc    Créer une nouvelle commande
// @access  Privé
router.post('/', validateOrder, orderController.createOrder);

// @route   GET /api/orders/my-orders
// @desc    Obtenir les commandes de l'utilisateur connecté
// @access  Privé
router.get('/my-orders', orderController.getMyOrders);

// @route   GET /api/orders/stats
// @desc    Obtenir les statistiques des commandes pour le tableau de bord client
// @access  Privé
router.get('/stats', orderController.getOrderStats);

// @route   GET /api/orders/:id
// @desc    Obtenir les détails d'une commande
// @access  Privé
router.get('/:id', orderController.getOrderById);

// @route   PUT /api/orders/:id/cancel
// @desc    Annuler une commande
// @access  Privé
router.put('/:id/cancel', [
  check('reason').optional().trim().escape()
], orderController.cancelOrder);

// Route publique pour le suivi des commandes
// @route   GET /api/orders/track/:orderNumber
// @desc    Suivre une commande
// @access  Public (mais vérification du propriétaire si connecté)
router.get('/track/:orderNumber', orderController.trackOrder);

// Routes administrateur
router.use(authorize('admin'));

// Les routes ci-dessous sont réservées aux administrateurs
// @route   GET /api/orders
// @desc    Obtenir toutes les commandes (admin)
// @access  Privé/Admin
router.get('/', orderController.getAllOrders);

// @route   PUT /api/orders/:id/status
// @desc    Mettre à jour le statut d'une commande (admin)
// @access  Privé/Admin
router.put('/:id/status', [
  check('status')
    .notEmpty().withMessage('Le statut est requis')
    .isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled'])
    .withMessage('Statut invalide. Les valeurs autorisées sont: pending, processing, shipped, delivered, cancelled'),
  check('trackingNumber')
    .optional()
    .trim()
    .escape()
    .isLength({ max: 50 })
    .withMessage('Le numéro de suivi ne peut pas dépasser 50 caractères'),
  check('notes')
    .optional()
    .trim()
    .escape()
    .isLength({ max: 500 })
    .withMessage('Les notes ne peuvent pas dépasser 500 caractères'),
  validate
], orderController.updateOrderStatus);

module.exports = router;
