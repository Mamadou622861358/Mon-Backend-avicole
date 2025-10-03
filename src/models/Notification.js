const mongoose = require('mongoose');
const mongoosePaginate = require('mongoose-paginate-v2');

const notificationSchema = new mongoose.Schema(
  {
    // Utilisateur destinataire de la notification
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Le destinataire est requis'],
      index: true
    },
    
    // Type de notification (ex: order_created, order_shipped, etc.)
    type: {
      type: String,
      required: [true, 'Le type de notification est requis'],
      trim: true,
      index: true
    },
    
    // Titre de la notification
    title: {
      type: String,
      required: [true, 'Le titre est requis'],
      trim: true
    },
    
    // Message détaillé de la notification
    message: {
      type: String,
      required: [true, 'Le message est requis'],
      trim: true
    },
    
    // Données supplémentaires liées à la notification
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    
    // Indique si la notification a été lue
    isRead: {
      type: Boolean,
      default: false,
      index: true
    },
    
    // Date de lecture de la notification
    readAt: {
      type: Date,
      default: null
    },
    
    // Utilisateur émetteur (optionnel, pour les notifications entre utilisateurs)
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    
    // Entité liée (ex: commande, produit, etc.)
    relatedEntity: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'relatedEntityModel',
      default: null
    },
    
    // Modèle de l'entité liée (pour la population dynamique)
    relatedEntityModel: {
      type: String,
      enum: ['Order', 'Product', 'Farm', 'User', 'ForumPost']
      // Pas de valeur par défaut: le champ est optionnel et n'est pas défini si non fourni
    },
    
    // Niveau de priorité (low, medium, high)
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    
    // Indique si un email a été envoyé pour cette notification
    emailSent: {
      type: Boolean,
      default: false
    },
    
    // Date d'envoi de l'email
    emailSentAt: {
      type: Date,
      default: null
    },
    
    // Métadonnées supplémentaires
    metadata: {
      type: Map,
      of: String,
      default: {}
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Index pour les requêtes fréquentes
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ type: 1, isRead: 1 });
notificationSchema.index({ createdAt: -1 });

// Plugin de pagination
notificationSchema.plugin(mongoosePaginate);

// Méthode pour marquer comme lue
notificationSchema.methods.markAsRead = async function() {
  if (this.isRead) return this;
  
  this.isRead = true;
  this.readAt = new Date();
  
  // Mettre à jour le compteur de notifications non lues de l'utilisateur
  await mongoose.model('User').findByIdAndUpdate(
    this.recipient,
    { $inc: { unreadNotifications: -1 } }
  );
  
  return this.save();
};

// Méthode statique pour créer et envoyer une notification
notificationSchema.statics.createAndSend = async function(notificationData) {
  const Notification = this;
  const { publishNotification } = require('../services/notificationService');
  
  // Créer la notification
  const notification = new Notification({
    ...notificationData,
    isRead: false
  });
  
  // Sauvegarder la notification
  await notification.save();
  
  // Publier la notification (envoi en temps réel et email si nécessaire)
  await publishNotification({
    ...notificationData,
    notificationId: notification._id
  });
  
  return notification;
};

// Middleware pour le compteur de notifications non lues
notificationSchema.post('save', async function(doc, next) {
  if (doc.isNew) {
    try {
      // Incrémenter le compteur de notifications non lues
      await mongoose.model('User').findByIdAndUpdate(
        doc.recipient,
        { $inc: { unreadNotifications: 1 } }
      );
    } catch (error) {
      console.error('Erreur lors de la mise à jour du compteur de notifications:', error);
    }
  }
  next();
});

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
