const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const reviewController = require('../controllers/reviewController');
const { protect, authorize } = require('../middleware/auth');

// Middleware de validation pour la création/mise à jour d'un avis
const validateReview = [
  check('target', 'La cible est requise').notEmpty(),
  check('targetModel', 'Le modèle cible est requis').isIn(['Product', 'Farm']),
  check('rating', 'La note est requise et doit être entre 1 et 5')
    .isInt({ min: 1, max: 5 }),
  check('title', 'Le titre est requis')
    .trim()
    .isLength({ min: 5, max: 100 })
    .withMessage('Le titre doit contenir entre 5 et 100 caractères'),
  check('comment', 'Le commentaire est requis')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Le commentaire doit contenir entre 10 et 2000 caractères'),
  check('photos').optional().isArray(),
  check('photos.*').isString().trim()
];

// Toutes les routes sont protégées par authentification
router.use(protect);

/**
 * @route   POST /api/reviews
 * @desc    Créer un nouvel avis
 * @access  Privé (utilisateurs authentifiés)
 */
router.post('/', validateReview, reviewController.createReview);

/**
 * @route   GET /api/reviews/target/:targetId
 * @desc    Récupérer les avis approuvés pour une cible (produit/ferme)
 * @access  Public (sans authentification requise)
 */
router.get('/target/:targetId', reviewController.getReviewsByTarget);

/**
 * @route   PUT /api/reviews/:id
 * @desc    Mettre à jour un avis existant
 * @access  Privé (auteur de l'avis ou admin)
 */
router.put('/:id', validateReview, reviewController.updateReview);

/**
 * @route   DELETE /api/reviews/:id
 * @desc    Supprimer un avis
 * @access  Privé (auteur de l'avis ou admin)
 */
router.delete('/:id', reviewController.deleteReview);

/**
 * @route   POST /api/reviews/:id/reply
 * @desc    Répondre à un avis (pour le vendeur/fermier)
 * @access  Privé (vendeur/fermier ou admin)
 */
router.post(
  '/:id/reply',
  [
    check('text', 'Le texte de la réponse est requis')
      .trim()
      .isLength({ min: 5, max: 1000 })
      .withMessage('La réponse doit contenir entre 5 et 1000 caractères')
  ],
  reviewController.replyToReview
);

/**
 * @route   POST /api/reviews/:id/flag
 * @desc    Signaler un avis
 * @access  Privé (utilisateurs authentifiés)
 */
router.post(
  '/:id/flag',
  [
    check('type', 'Le type de signalement est requis')
      .isIn(['spam', 'inappropriate', 'fake', 'other']),
    check('reason')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('La raison ne peut pas dépasser 500 caractères')
  ],
  reviewController.flagReview
);

/**
 * @route   POST /api/reviews/:id/helpful
 * @desc    Marquer un avis comme utile ou non
 * @access  Privé (utilisateurs authentifiés)
 */
router.post(
  '/:id/helpful',
  [
    check('isHelpful', 'La valeur isHelpful doit être un booléen')
      .optional()
      .isBoolean()
  ],
  reviewController.markReviewHelpful
);

// Routes d'administration (protégées par le rôle admin)
router.use(authorize('admin'));

/**
 * @route   GET /api/reviews
 * @desc    Récupérer tous les avis (pour l'administration)
 * @access  Privé (admin)
 */
router.get(
  '/',
  [
    check('status').optional().isIn(['pending', 'approved', 'rejected']),
    check('targetModel').optional().isIn(['Product', 'Farm']),
    check('minRating').optional().isInt({ min: 1, max: 5 }),
    check('maxRating').optional().isInt({ min: 1, max: 5 }),
    check('hasPhotos').optional().isBoolean(),
    check('page').optional().isInt({ min: 1 }),
    check('limit').optional().isInt({ min: 1, max: 100 })
  ],
  reviewController.getAllReviews
);

/**
 * @route   GET /api/reviews/:id
 * @desc    Récupérer un avis par son ID (pour l'administration)
 * @access  Privé (admin)
 */
router.get('/:id', reviewController.getReviewById);

/**
 * @route   PUT /api/reviews/:id/status
 * @desc    Mettre à jour le statut d'un avis (pour la modération)
 * @access  Privé (admin)
 */
router.put(
  '/:id/status',
  [
    check('status', 'Le statut est requis')
      .isIn(['pending', 'approved', 'rejected']),
    check('reason')
      .if((value, { req }) => req.body.status === 'rejected')
      .notEmpty()
      .withMessage('La raison du rejet est requise')
      .isLength({ max: 1000 })
      .withMessage('La raison ne peut pas dépasser 1000 caractères')
  ],
  reviewController.updateReviewStatus
);

/**
 * @route   GET /api/reviews/flags/summary
 * @desc    Récupérer un résumé des signalements (pour le tableau de bord admin)
 * @access  Privé (admin)
 */
router.get('/flags/summary', reviewController.getFlagSummary);

module.exports = router;
