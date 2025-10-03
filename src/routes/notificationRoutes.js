const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

// Appliquer le middleware d'authentification à toutes les routes
router.use(protect);

/**
 * @route   GET /api/notifications
 * @desc    Récupérer les notifications de l'utilisateur connecté
 * @access  Privé
 */
router.get('/', notificationController.getMyNotifications);

/**
 * @route   PUT /api/notifications/:id/read
 * @desc    Marquer une notification comme lue
 * @access  Privé
 */
router.put('/:id/read', notificationController.markAsRead);

/**
 * @route   PUT /api/notifications/read-all
 * @desc    Marquer toutes les notifications comme lues
 * @access  Privé
 */
router.put('/read-all', notificationController.markAllAsRead);

/**
 * @route   DELETE /api/notifications/:id
 * @desc    Supprimer une notification
 * @access  Privé
 */
router.delete('/:id', notificationController.deleteNotification);

/**
 * @route   DELETE /api/notifications
 * @desc    Supprimer toutes les notifications
 * @access  Privé
 */
router.delete('/', notificationController.deleteAllNotifications);

/**
 * @route   PUT /api/notifications/preferences
 * @desc    Mettre à jour les préférences de notification
 * @access  Privé
 */
router.put('/preferences', notificationController.updateNotificationPreferences);

module.exports = router;
