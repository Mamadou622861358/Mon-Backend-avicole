const mongoose = require('mongoose');

// Schéma pour les conversations
const conversationSchema = new mongoose.Schema({
  // Participants de la conversation
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['client', 'admin', 'producteur'],
      required: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    lastSeen: {
      type: Date,
      default: Date.now
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  
  // Type de conversation
  type: {
    type: String,
    enum: ['support', 'producteurs', 'livraison', 'general'],
    required: true,
    default: 'support'
  },
  
  // Titre de la conversation
  title: {
    type: String,
    trim: true,
    maxlength: [100, 'Le titre ne peut pas dépasser 100 caractères']
  },
  
  // Statut de la conversation
  status: {
    type: String,
    enum: ['active', 'closed', 'archived'],
    default: 'active'
  },
  
  // Dernier message
  lastMessage: {
    content: String,
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    sentAt: Date,
    messageType: {
      type: String,
      enum: ['text', 'image', 'file', 'system'],
      default: 'text'
    }
  },
  
  // Métadonnées
  metadata: {
    priority: {
      type: String,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal'
    },
    category: {
      type: String,
      enum: ['commande', 'livraison', 'produit', 'technique', 'autre'],
      default: 'autre'
    },
    tags: [String]
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Schéma pour les messages
const messageSchema = new mongoose.Schema({
  // Conversation à laquelle appartient le message
  conversation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Conversation',
    required: true,
    index: true
  },
  
  // Expéditeur du message (non requis pour les messages système/auto_reply)
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: function() { return this.messageType !== 'system' && this.messageType !== 'auto_reply'; }
  },
  
  // Contenu du message
  content: {
    type: String,
    required: [true, 'Le contenu du message est requis'],
    trim: true,
    maxlength: [2000, 'Le message ne peut pas dépasser 2000 caractères']
  },
  
  // Type de message
  messageType: {
    type: String,
    enum: ['text', 'image', 'file', 'system', 'auto_reply'],
    default: 'text'
  },
  
  // Fichiers attachés
  attachments: [{
    filename: {
      type: String,
      required: true
    },
    originalName: String,
    mimeType: String,
    size: Number,
    url: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Statut du message
  status: {
    type: String,
    enum: ['sent', 'delivered', 'read', 'failed'],
    default: 'sent'
  },
  
  // Accusés de réception
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Message parent (pour les réponses)
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  
  // Réactions au message
  reactions: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    emoji: {
      type: String,
      required: true
    },
    reactedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Métadonnées
  metadata: {
    ipAddress: String,
    userAgent: String,
    isAutoReply: {
      type: Boolean,
      default: false
    },
    autoReplyType: {
      type: String,
      enum: ['welcome', 'business_hours', 'away', 'faq']
    }
  },
  
  // Soft delete
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: Date,
  deletedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index pour les requêtes fréquentes
conversationSchema.index({ 'participants.user': 1, status: 1 });
conversationSchema.index({ type: 1, status: 1 });
conversationSchema.index({ updatedAt: -1 });

messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });
messageSchema.index({ status: 1, createdAt: -1 });

// Middleware pour mettre à jour la conversation après chaque message
messageSchema.post('save', async function() {
  if (!this.isDeleted) {
    await mongoose.model('Conversation').findByIdAndUpdate(this.conversation, {
      lastMessage: {
        content: this.content,
        sender: this.sender,
        sentAt: this.createdAt,
        messageType: this.messageType
      },
      updatedAt: new Date()
    });
  }
});

// Méthodes pour la conversation
conversationSchema.methods.addParticipant = async function(userId, role) {
  const existingParticipant = this.participants.find(p => p.user.equals(userId));
  
  if (existingParticipant) {
    existingParticipant.isActive = true;
    existingParticipant.joinedAt = new Date();
  } else {
    this.participants.push({
      user: userId,
      role,
      joinedAt: new Date(),
      isActive: true
    });
  }
  
  return this.save();
};

conversationSchema.methods.removeParticipant = async function(userId) {
  const participant = this.participants.find(p => p.user.equals(userId));
  
  if (participant) {
    participant.isActive = false;
  }
  
  return this.save();
};

conversationSchema.methods.markAsRead = async function(userId) {
  const participant = this.participants.find(p => p.user.equals(userId));
  
  if (participant) {
    participant.lastSeen = new Date();
  }
  
  return this.save();
};

// Méthodes pour les messages
messageSchema.methods.markAsRead = async function(userId) {
  const existingRead = this.readBy.find(r => r.user.equals(userId));
  
  if (!existingRead) {
    this.readBy.push({
      user: userId,
      readAt: new Date()
    });
    
    this.status = 'read';
    await this.save();
  }
  
  return this;
};

messageSchema.methods.addReaction = async function(userId, emoji) {
  const existingReaction = this.reactions.find(r => r.user.equals(userId));
  
  if (existingReaction) {
    existingReaction.emoji = emoji;
    existingReaction.reactedAt = new Date();
  } else {
    this.reactions.push({
      user: userId,
      emoji,
      reactedAt: new Date()
    });
  }
  
  return this.save();
};

messageSchema.methods.removeReaction = async function(userId) {
  this.reactions = this.reactions.filter(r => !r.user.equals(userId));
  return this.save();
};

// Méthode statique pour créer une réponse automatique
messageSchema.statics.createAutoReply = async function(conversationId, type, customMessage = null) {
  const autoReplies = {
    welcome: "Bienvenue sur GuinéeAvicole ! Comment pouvons-nous vous aider aujourd'hui ?",
    business_hours: "Merci pour votre message. Nos heures d'ouverture sont de 8h à 18h, du lundi au vendredi. Nous vous répondrons dès que possible.",
    away: "Nous sommes actuellement absents. Votre message est important pour nous et nous vous répondrons dans les plus brefs délais.",
    faq: "Pour des réponses rapides, consultez notre FAQ. Sinon, nous vous répondrons personnellement sous peu."
  };
  
  const content = customMessage || autoReplies[type] || autoReplies.welcome;
  
  const autoReply = new this({
    conversation: conversationId,
    sender: null, // Message système
    content,
    messageType: 'auto_reply',
    status: 'delivered',
    metadata: {
      isAutoReply: true,
      autoReplyType: type
    }
  });
  
  return autoReply.save();
};

const Conversation = mongoose.model('Conversation', conversationSchema);
const Message = mongoose.model('Message', messageSchema);

module.exports = {
  Conversation,
  Message
};
