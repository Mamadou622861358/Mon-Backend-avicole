const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { body } = require('express-validator');

const chatController = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

// Configuration multer pour les fichiers de chat
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/chat/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 5
  },
  fileFilter: function (req, file, cb) {
    // Accepter images, documents et fichiers audio
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|txt|mp3|wav|ogg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Type de fichier non autorisé'));
    }
  }
});

// Validation pour la création de conversation
const validateConversation = [
  body('participants')
    .isArray({ min: 1 })
    .withMessage('Au moins un participant est requis'),
  body('participants.*.user')
    .isMongoId()
    .withMessage('ID utilisateur invalide'),
  body('participants.*.role')
    .isIn(['client', 'admin', 'producteur'])
    .withMessage('Rôle invalide'),
  body('type')
    .isIn(['support', 'producteurs', 'livraison', 'general'])
    .withMessage('Type de conversation invalide'),
  body('title')
    .optional()
    .isLength({ min: 1, max: 100 })
    .withMessage('Le titre doit contenir entre 1 et 100 caractères')
];

// Validation pour l'envoi de message
const validateMessage = [
  body('content')
    .isLength({ min: 1, max: 2000 })
    .withMessage('Le message doit contenir entre 1 et 2000 caractères'),
  body('messageType')
    .optional()
    .isIn(['text', 'image', 'file', 'system'])
    .withMessage('Type de message invalide'),
  body('replyTo')
    .optional()
    .isMongoId()
    .withMessage('ID de message invalide')
];

/**
 * @route GET /api/chat/conversations
 * @desc Obtenir toutes les conversations de l'utilisateur
 * @access Privé
 */
router.get('/conversations', protect, chatController.getConversations);

/**
 * @route POST /api/chat/conversations
 * @desc Créer une nouvelle conversation
 * @access Privé
 */
router.post('/conversations', protect, validateConversation, chatController.createConversation);

/**
 * @route GET /api/chat/conversations/:id/messages
 * @desc Obtenir les messages d'une conversation
 * @access Privé
 */
router.get('/conversations/:id/messages', protect, chatController.getMessages);

/**
 * @route POST /api/chat/conversations/:id/messages
 * @desc Envoyer un message dans une conversation
 * @access Privé
 */
router.post('/conversations/:id/messages', 
  protect, 
  upload.array('attachments', 5), 
  validateMessage, 
  chatController.sendMessage
);

/**
 * @route PUT /api/chat/messages/:id/read
 * @desc Marquer un message comme lu
 * @access Privé
 */
router.put('/messages/:id/read', protect, chatController.markMessageAsRead);

/**
 * @route POST /api/chat/messages/:id/reactions
 * @desc Ajouter une réaction à un message
 * @access Privé
 */
router.post('/messages/:id/reactions', 
  protect,
  [body('emoji').notEmpty().withMessage('Emoji requis')],
  chatController.addReaction
);

/**
 * @route DELETE /api/chat/messages/:id/reactions
 * @desc Supprimer une réaction d'un message
 * @access Privé
 */
router.delete('/messages/:id/reactions', protect, chatController.removeReaction);

/**
 * @route PUT /api/chat/conversations/:id/close
 * @desc Fermer une conversation
 * @access Privé
 */
router.put('/conversations/:id/close', protect, chatController.closeConversation);

/**
 * @route GET /api/chat/search
 * @desc Rechercher dans les conversations et messages
 * @access Privé
 */
router.get('/search', protect, chatController.searchChat);

module.exports = router;
