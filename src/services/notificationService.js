const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail } = require('./emailService');
// Pour les notifications en temps réel via Socket.IO
let io = null;

// Fonction pour initialiser Socket.IO
const initializeSocketIO = (socketInstance) => {
  io = socketInstance;
};

// Fonction pour obtenir l'instance Socket.IO
const getSocketIO = () => io;

/**
 * Publie une notification pour un utilisateur
 * @param {Object} data - Données de la notification
 * @param {string} data.recipient - ID de l'utilisateur destinataire
 * @param {string} data.type - Type de notification (ex: 'order_created', 'order_shipped')
 * @param {string} data.title - Titre de la notification
 * @param {string} data.message - Message de la notification
 * @param {Object} [data.data] - Données supplémentaires
 * @param {boolean} [data.sendEmail=true] - Si vrai, envoie également un email
 * @returns {Promise<Object>} La notification créée
 */
const publishNotification = async ({
  recipient,
  type,
  title,
  message,
  data = {},
  sendEmail: shouldSendEmail = true
}) => {
  try {
    // Créer la notification dans la base de données
    const notification = new Notification({
      recipient,
      type,
      title,
      message,
      data,
      isRead: false
    });

    await notification.save();

    // Envoyer une notification en temps réel via Socket.IO
    if (io) {
      io.to(`user_${recipient}`).emit('notification', notification);
    }

    // Mettre à jour le compteur de notifications non lues
    await User.findByIdAndUpdate(recipient, { $inc: { unreadNotifications: 1 } });

    // Envoyer un email si nécessaire
    if (shouldSendEmail) {
      try {
        const user = await User.findById(recipient).select('email name');
        if (user && user.email) {
          await sendEmail({
            to: user.email,
            subject: title,
            template: 'notification',
            context: {
              name: user.name,
              title,
              message,
              ...data
            }
          });
        }
      } catch (emailError) {
        console.error('Erreur lors de l\'envoi de l\'email de notification:', emailError);
        // Ne pas échouer la fonction à cause d'une erreur d'email
      }
    }

    return notification;
  } catch (error) {
    console.error('Erreur lors de la publication de la notification:', error);
    throw error;
  }
};

/**
 * Marque une notification comme lue
 * @param {string} notificationId - ID de la notification
 * @param {string} userId - ID de l'utilisateur qui marque la notification comme lue
 * @returns {Promise<Object>} La notification mise à jour
 */
const markAsRead = async (notificationId, userId) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, recipient: userId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      throw new Error('Notification non trouvée ou non autorisée');
    }

    // Mettre à jour le compteur de notifications non lues
    await User.findByIdAndUpdate(userId, { $inc: { unreadNotifications: -1 } });

    return notification;
  } catch (error) {
    console.error('Erreur lors du marquage de la notification comme lue:', error);
    throw error;
  }
};

/**
 * Marque toutes les notifications comme lues pour un utilisateur
 * @param {string} userId - ID de l'utilisateur
 * @returns {Promise<Object>} Résultat de la mise à jour
 */
const markAllAsRead = async (userId) => {
  try {
    const result = await Notification.updateMany(
      { recipient: userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    // Réinitialiser le compteur de notifications non lues
    await User.findByIdAndUpdate(userId, { unreadNotifications: 0 });

    return result;
  } catch (error) {
    console.error('Erreur lors du marquage de toutes les notifications comme lues:', error);
    throw error;
  }
};

/**
 * Récupère les notifications d'un utilisateur
 * @param {string} userId - ID de l'utilisateur
 * @param {Object} [options] - Options de pagination
 * @param {number} [options.limit=10] - Nombre de notifications à récupérer
 * @param {number} [options.page=1] - Numéro de la page
 * @param {boolean} [options.unreadOnly=false] - Si vrai, ne renvoie que les notifications non lues
 * @returns {Promise<Object>} Les notifications et les métadonnées de pagination
 */
const getUserNotifications = async (userId, { limit = 10, page = 1, unreadOnly = false } = {}) => {
  try {
    const query = { recipient: userId };
    
    if (unreadOnly) {
      query.isRead = false;
    }

    const options = {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      sort: { createdAt: -1 },
      populate: [
        { path: 'sender', select: 'name avatar' },
        { path: 'relatedEntity', select: 'name' }
      ]
    };

    const result = await Notification.paginate(query, options);
    
    return {
      notifications: result.docs,
      pagination: {
        total: result.totalDocs,
        limit: result.limit,
        page: result.page,
        pages: result.totalPages,
        hasNext: result.hasNextPage,
        hasPrev: result.hasPrevPage
      }
    };
  } catch (error) {
    console.error('Erreur lors de la récupération des notifications:', error);
    throw error;
  }
};

/**
 * Envoie une notification broadcast à tous les utilisateurs d'un rôle spécifique
 * @param {Object} data - Données de la notification
 * @param {string} data.title - Titre de la notification
 * @param {string} data.message - Message de la notification
 * @param {string} [data.type='info'] - Type de notification
 * @param {string} [data.targetRole] - Rôle cible (optionnel)
 * @param {Object} [data.data] - Données supplémentaires
 * @returns {Promise<Object>} Résultat de l'envoi
 */
const sendBroadcastNotification = async ({
  title,
  message,
  type = 'info',
  targetRole = null,
  data = {}
}) => {
  try {
    // Construire la requête pour les utilisateurs cibles
    const userQuery = targetRole ? { role: targetRole } : {};
    const users = await User.find(userQuery).select('_id');
    
    // Créer les notifications pour tous les utilisateurs
    const notifications = users.map(user => ({
      recipient: user._id,
      type: `broadcast_${type}`,
      title,
      message,
      data,
      isRead: false
    }));
    
    // Insérer toutes les notifications en une seule opération
    const createdNotifications = await Notification.insertMany(notifications);
    
    // Mettre à jour les compteurs de notifications non lues
    await User.updateMany(
      userQuery,
      { $inc: { unreadNotifications: 1 } }
    );
    
    // Envoyer les notifications en temps réel via Socket.IO
    if (io) {
      users.forEach(user => {
        io.to(`user_${user._id}`).emit('notification', {
          type: `broadcast_${type}`,
          title,
          message,
          data
        });
      });
    }
    
    return {
      success: true,
      recipientCount: users.length,
      notificationsCreated: createdNotifications.length
    };
  } catch (error) {
    console.error('Erreur lors de l\'envoi de la notification broadcast:', error);
    throw error;
  }
};

/**
 * Supprime les anciennes notifications (nettoyage automatique)
 * @param {number} [daysOld=30] - Nombre de jours pour considérer une notification comme ancienne
 * @returns {Promise<Object>} Résultat de la suppression
 */
const cleanupOldNotifications = async (daysOld = 30) => {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    
    const result = await Notification.deleteMany({
      createdAt: { $lt: cutoffDate },
      isRead: true
    });
    
    return {
      success: true,
      deletedCount: result.deletedCount
    };
  } catch (error) {
    console.error('Erreur lors du nettoyage des notifications:', error);
    throw error;
  }
};

/**
 * Obtient les statistiques des notifications
 * @param {string} [userId] - ID de l'utilisateur (optionnel, pour les stats globales si omis)
 * @returns {Promise<Object>} Statistiques des notifications
 */
const getNotificationStats = async (userId = null) => {
  try {
    const matchStage = userId ? { recipient: userId } : {};
    
    const stats = await Notification.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          unread: {
            $sum: {
              $cond: [{ $eq: ['$isRead', false] }, 1, 0]
            }
          },
          read: {
            $sum: {
              $cond: [{ $eq: ['$isRead', true] }, 1, 0]
            }
          },
          byType: {
            $push: {
              type: '$type',
              isRead: '$isRead'
            }
          }
        }
      }
    ]);
    
    // Grouper par type
    const typeStats = {};
    if (stats[0]?.byType) {
      stats[0].byType.forEach(item => {
        if (!typeStats[item.type]) {
          typeStats[item.type] = { total: 0, unread: 0, read: 0 };
        }
        typeStats[item.type].total++;
        if (item.isRead) {
          typeStats[item.type].read++;
        } else {
          typeStats[item.type].unread++;
        }
      });
    }
    
    return {
      total: stats[0]?.total || 0,
      unread: stats[0]?.unread || 0,
      read: stats[0]?.read || 0,
      byType: typeStats
    };
  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques:', error);
    throw error;
  }
};

module.exports = {
  initializeSocketIO,
  getSocketIO,
  publishNotification,
  markAsRead,
  markAllAsRead,
  getUserNotifications,
  sendBroadcastNotification,
  cleanupOldNotifications,
  getNotificationStats
};
