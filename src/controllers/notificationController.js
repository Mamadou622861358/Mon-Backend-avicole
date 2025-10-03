const Notification = require('../models/Notification');
const { publishNotification } = require('../services/notificationService');
const { validationResult } = require('express-validator');
const mongoose = require('mongoose');

/**
 * @desc    Récupérer les notifications de l'utilisateur connecté
 * @route   GET /api/notifications
 * @access  Privé
 */
const getMyNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 10, unreadOnly } = req.query;
    const userId = req.user.id;
    
    const query = { recipient: userId };
    
    // Filtrer par statut de lecture si spécifié
    if (unreadOnly === 'true') {
      query.isRead = false;
    }
    
    const options = {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      sort: { createdAt: -1 },
      populate: [
        { path: 'sender', select: 'name photo' },
        { path: 'relatedEntity', select: 'name title' }
      ]
    };
    
    const notifications = await Notification.paginate(query, options);
    
    // Marquer comme lues si ce n'est pas une requête de notifications non lues
    if (unreadOnly !== 'true') {
      // Mettre à jour en arrière-plan sans attendre
      Notification.updateMany(
        { _id: { $in: notifications.docs.filter(n => !n.isRead).map(n => n._id) } },
        { $set: { isRead: true, readAt: new Date() } }
      ).exec();
      
      // Mettre à jour le compteur de l'utilisateur
      if (notifications.docs.some(n => !n.isRead)) {
        await mongoose.model('User').findByIdAndUpdate(
          userId,
          { unreadNotifications: 0 }
        );
      }
    }
    
    res.status(200).json({
      success: true,
      data: {
        notifications: notifications.docs,
        pagination: {
          total: notifications.totalDocs,
          limit: notifications.limit,
          page: notifications.page,
          pages: notifications.totalPages,
          hasNext: notifications.hasNextPage,
          hasPrev: notifications.hasPrevPage
        }
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des notifications',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Marquer une notification comme lue
 * @route   PUT /api/notifications/:id/read
 * @access  Privé
 */
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification non trouvée ou non autorisée'
      });
    }
    
    // Mettre à jour le compteur de notifications non lues
    await mongoose.model('User').findByIdAndUpdate(
      req.user.id,
      { $inc: { unreadNotifications: -1 } }
    );
    
    res.status(200).json({
      success: true,
      data: notification
    });
    
  } catch (error) {
    console.error('Erreur lors du marquage de la notification comme lue:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors du marquage de la notification comme lue',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Marquer toutes les notifications comme lues
 * @route   PUT /api/notifications/read-all
 * @access  Privé
 */
const markAllAsRead = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const userId = req.user.id;
    
    // Marquer toutes les notifications non lues comme lues
    const result = await Notification.updateMany(
      { recipient: userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
      { session }
    );
    
    // Réinitialiser le compteur de notifications non lues
    await mongoose.model('User').findByIdAndUpdate(
      userId,
      { unreadNotifications: 0 },
      { session }
    );
    
    await session.commitTransaction();
    session.endSession();
    
    res.status(200).json({
      success: true,
      data: {
        modifiedCount: result.nModified
      },
      message: 'Toutes les notifications ont été marquées comme lues'
    });
    
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    console.error('Erreur lors du marquage de toutes les notifications comme lues:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors du marquage des notifications comme lues',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Supprimer une notification
 * @route   DELETE /api/notifications/:id
 * @access  Privé
 */
const deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user.id
    });
    
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification non trouvée ou non autorisée'
      });
    }
    
    // Si la notification n'était pas lue, mettre à jour le compteur
    if (!notification.isRead) {
      await mongoose.model('User').findByIdAndUpdate(
        req.user.id,
        { $inc: { unreadNotifications: -1 } }
      );
    }
    
    res.status(200).json({
      success: true,
      data: {},
      message: 'Notification supprimée avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la suppression de la notification:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression de la notification',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Supprimer toutes les notifications
 * @route   DELETE /api/notifications
 * @access  Privé
 */
const deleteAllNotifications = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const userId = req.user.id;
    
    // Compter les notifications non lues avant suppression
    const unreadCount = await Notification.countDocuments({
      recipient: userId,
      isRead: false
    });
    
    // Supprimer toutes les notifications de l'utilisateur
    await Notification.deleteMany({ recipient: userId }, { session });
    
    // Mettre à jour le compteur de notifications non lues
    if (unreadCount > 0) {
      await mongoose.model('User').findByIdAndUpdate(
        userId,
        { $inc: { unreadNotifications: -unreadCount } },
        { session }
      );
    }
    
    await session.commitTransaction();
    session.endSession();
    
    res.status(200).json({
      success: true,
      data: { deletedCount: unreadCount },
      message: 'Toutes les notifications ont été supprimées'
    });
    
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    console.error('Erreur lors de la suppression des notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression des notifications',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Mettre à jour les préférences de notification
 * @route   PUT /api/notifications/preferences
 * @access  Privé
 */
const updateNotificationPreferences = async (req, res) => {
  try {
    const { preferences } = req.body;
    const userId = req.user.id;
    
    // Valider les préférences
    const validPreferences = {
      email: typeof preferences.email === 'boolean' ? preferences.email : true,
      push: typeof preferences.push === 'boolean' ? preferences.push : true,
      orderUpdates: typeof preferences.orderUpdates === 'boolean' ? preferences.orderUpdates : true,
      promotions: typeof preferences.promotions === 'boolean' ? preferences.promotions : true,
      news: typeof preferences.news === 'boolean' ? preferences.news : true
    };
    
    // Mettre à jour les préférences de l'utilisateur
    const user = await mongoose.model('User').findByIdAndUpdate(
      userId,
      { 'notificationPreferences': validPreferences },
      { new: true, runValidators: true }
    );
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    res.status(200).json({
      success: true,
      data: {
        notificationPreferences: user.notificationPreferences
      },
      message: 'Préférences de notification mises à jour avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la mise à jour des préférences de notification:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour des préférences de notification',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
  updateNotificationPreferences
};
