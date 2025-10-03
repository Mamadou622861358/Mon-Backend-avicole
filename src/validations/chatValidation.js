const { body, query, param } = require('express-validator');

// Validation pour créer une conversation
const validateCreateConversation = [
  body('participants')
    .isArray({ min: 1 })
    .withMessage('Au moins un participant est requis'),
  body('participants.*.user')
    .isMongoId()
    .withMessage('ID utilisateur invalide'),
  body('participants.*.role')
    .isIn(['client', 'admin', 'producteur'])
    .withMessage('Rôle de participant invalide'),
  body('type')
    .isIn(['support', 'producteurs', 'livraison', 'general'])
    .withMessage('Type de conversation invalide'),
  body('title')
    .optional()
    .isLength({ min: 1, max: 100 })
    .withMessage('Le titre doit contenir entre 1 et 100 caractères')
];

// Validation pour envoyer un message
const validateSendMessage = [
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
    .withMessage('ID de message de réponse invalide')
];

// Validation pour les réactions
const validateReaction = [
  body('emoji')
    .notEmpty()
    .withMessage('Emoji requis')
    .isLength({ min: 1, max: 10 })
    .withMessage('Emoji invalide')
];

// Validation pour la recherche
const validateSearch = [
  query('q')
    .isLength({ min: 2, max: 100 })
    .withMessage('Le terme de recherche doit contenir entre 2 et 100 caractères'),
  query('type')
    .optional()
    .isIn(['support', 'producteurs', 'livraison', 'general'])
    .withMessage('Type de conversation invalide'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Numéro de page invalide'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limite invalide (1-100)')
];

// Validation pour les paramètres d'ID
const validateMongoId = [
  param('id')
    .isMongoId()
    .withMessage('ID invalide')
];

module.exports = {
  validateCreateConversation,
  validateSendMessage,
  validateReaction,
  validateSearch,
  validateMongoId
};
