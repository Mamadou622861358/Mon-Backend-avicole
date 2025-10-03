const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
  // Informations personnelles
  nom: {
    type: String,
    required: [true, 'Le nom est requis'],
    trim: true,
    minlength: [2, 'Le nom doit contenir au moins 2 caractères']
  },
  prenom: {
    type: String,
    required: [true, 'Le prénom est requis'],
    trim: true,
    minlength: [2, 'Le prénom doit contenir au moins 2 caractères']
  },
  email: {
    type: String,
    required: [true, 'L\'email est requis'],
    unique: true,
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Veuillez entrer un email valide']
  },
  telephone: {
    type: String,
    required: [true, 'Le numéro de téléphone est requis'],
    trim: true,
    match: [/^[\+]?[0-9\s\-\(\)]{8,20}$/, 'Veuillez entrer un numéro de téléphone valide']
  },
  adresse: {
    type: String,
    required: [true, 'L\'adresse est requise'],
    trim: true
  },
  bio: {
    type: String,
    maxlength: [500, 'La biographie ne peut pas dépasser 500 caractères'],
    trim: true
  },
  
  // Compteur de notifications non lues
  unreadNotifications: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Préférences de notifications
  notificationPreferences: {
    email: {
      type: Boolean,
      default: true
    },
    push: {
      type: Boolean,
      default: true
    },
    orderUpdates: {
      type: Boolean,
      default: true
    },
    promotions: {
      type: Boolean,
      default: true
    },
    news: {
      type: Boolean,
      default: true
    }
  },
  
  // Authentification
  password: {
    type: String,
    required: [true, 'Le mot de passe est requis'],
    minlength: [8, 'Le mot de passe doit contenir au moins 8 caractères'],
    select: false
  },

  // Préférences de notifications
  notificationPreferences: {
    email: {
      orderUpdates: { type: Boolean, default: true },
      promotions: { type: Boolean, default: true },
      productUpdates: { type: Boolean, default: true },
      farmUpdates: { type: Boolean, default: true },
      reviewReplies: { type: Boolean, default: true },
      reviewStatusUpdates: { type: Boolean, default: true },
      accountActivity: { type: Boolean, default: true },
      flaggedContent: { type: Boolean, default: true }
    },
    push: {
      orderUpdates: { type: Boolean, default: true },
      promotions: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      reviewReplies: { type: Boolean, default: true },
      reviewStatusUpdates: { type: Boolean, default: true },
      accountActivity: { type: Boolean, default: true },
      flaggedContent: { type: Boolean, default: true }
    },
    sms: {
      orderUpdates: { type: Boolean, default: false },
      promotions: { type: Boolean, default: false },
      accountActivity: { type: Boolean, default: false },
      reviewStatusUpdates: { type: Boolean, default: false }
    },
    marketingEmails: { type: Boolean, default: true },
    newsletter: { type: Boolean, default: true },
    reviewReminders: { type: Boolean, default: true },
    sellerReviewRequests: { type: Boolean, default: true }
  },
  
  // Adresses enregistrées
  addresses: [{
    type: {
      type: String,
      enum: ['home', 'work', 'other'],
      default: 'home'
    },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String },
    postalCode: { type: String, required: true },
    country: { type: String, default: 'Guinée' },
    isDefault: { type: Boolean, default: false },
    phone: { type: String },
    notes: { type: String }
  }],
  
  // Historique des commandes
  orderHistory: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  }],
  
  // Liste de souhaits
  wishlist: [{
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Fermes suivies
  followedFarms: [{
    farm: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farm'
    },
    followedAt: {
      type: Date,
      default: Date.now
    },
    notificationsEnabled: {
      type: Boolean,
      default: true
    }
  }],
  
  // Références vers les avis donnés par l'utilisateur
  givenReviews: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Review'
  }],
  
  // Références vers les avis reçus (pour les vendeurs)
  receivedReviews: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Review'
  }],
  
  // Statistiques des avis
  reviewStats: {
    averageRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    ratingDistribution: {
      '1': { type: Number, default: 0 },
      '2': { type: Number, default: 0 },
      '3': { type: Number, default: 0 },
      '4': { type: Number, default: 0 },
      '5': { type: Number, default: 0 }
    },
    helpfulVotesReceived: { type: Number, default: 0 },
    helpfulVotesGiven: { type: Number, default: 0 },
    flagsReceived: { type: Number, default: 0 },
    flagsGiven: { type: Number, default: 0 },
    reviewsWithMedia: { type: Number, default: 0 },
    sellerResponses: { type: Number, default: 0 },
    averageResponseTime: { type: Number, default: 0 } // en heures
  },
  
  // Dernière activité liée aux avis
  lastReviewActivity: {
    lastReviewDate: Date,
    lastFlaggedReview: Date,
    lastHelpfulVote: Date,
    lastFlag: Date,
    lastResponse: Date
  },
  
  // Préférences de notification pour les avis
  reviewPreferences: {
    notifyOnNewReview: { type: Boolean, default: true },
    notifyOnReply: { type: Boolean, default: true },
    notifyOnFlag: { type: Boolean, default: true },
    notifyOnHelpfulVote: { type: Boolean, default: true },
    minRatingForNotification: { type: Number, min: 1, max: 5, default: 3 },
    autoPublishReviews: { type: Boolean, default: true },
    allowComments: { type: Boolean, default: true },
    allowPhotos: { type: Boolean, default: true },
    showInSearch: { type: Boolean, default: true },
    anonymousReviews: { type: Boolean, default: false }
  },
  
  // Dernière activité
  lastActive: {
    type: Date,
    default: Date.now
  },
  
  // Métadonnées
  metadata: {
    type: Map,
    of: String,
    default: {}
  },
  photo: {
    type: String,
    default: 'default-profile.png'
  },
  role: {
    type: String,
    enum: {
      values: ['client', 'admin', 'moderator'],
      message: 'Rôle non valide'
    },
    default: 'client'
  },
  
  // Sécurité
  isActive: {
    type: Boolean,
    default: true
  },
  loginAttempts: {
    type: Number,
    default: 0,
    select: false
  },
  lockUntil: {
    type: Date,
    select: false
  },
  passwordChangedAt: Date,
  passwordResetToken: String,
  passwordResetExpires: Date,
  
  // Vérification
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationToken: String,
  verificationExpires: Date,
  
  // Préférences
  preferences: {
    notifications: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      newsletter: { type: Boolean, default: true }
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'light'
    },
    language: {
      type: String,
      default: 'fr',
      enum: ['fr', 'en']
    }
  },
  
  // Réseaux sociaux
  socialMedia: {
    facebook: { type: String, trim: true },
    twitter: { type: String, trim: true },
    instagram: { type: String, trim: true },
    linkedin: { type: String, trim: true }
  },
  
  // Métadonnées
  lastLogin: Date,
  lastActive: Date,
  deviceInfo: [{
    deviceId: String,
    userAgent: String,
    lastUsed: Date,
    ipAddress: String
  }],
  
  // Relations
  favorites: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  
  // Horodatages
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Middleware pour le hachage du mot de passe avant la sauvegarde
userSchema.pre('save', async function(next) {
  // Ne pas hacher le mot de passe s'il n'a pas été modifié
  if (!this.isModified('password')) return next();
  
  try {
    // Hacher le mot de passe avec un coût de 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    
    // Mettre à jour la date de modification du mot de passe
    if (!this.isNew) {
      this.passwordChangedAt = Date.now() - 1000; // S'assurer que le token est émis après
    }
    
    next();
  } catch (error) {
    next(error);
  }
});

// Mettre à jour le champ updatedAt avant chaque sauvegarde
userSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Méthode pour comparer les mots de passe
userSchema.methods.comparePassword = async function(candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword || this.password);
};

// Vérifier si le mot de passe a été changé après l'émission du token
userSchema.methods.changedPasswordAfter = function(JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return JWTTimestamp < changedTimestamp;
  }
  return false; // Le mot de passe n'a pas été changé
};

// Créer un token de réinitialisation de mot de passe
userSchema.methods.createPasswordResetToken = function() {
  const resetToken = crypto.randomBytes(32).toString('hex');
  
  this.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
    
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  
  return resetToken;
};

// Vérifier si le compte est verrouillé
userSchema.methods.isAccountLocked = function() {
  return this.lockUntil && this.lockUntil > Date.now();
};

// Incrémenter les tentatives de connexion
userSchema.methods.incrementLoginAttempts = async function() {
  // Si la période de verrouillage est expirée, réinitialiser
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return await this.updateOne({
      $set: { loginAttempts: 1 },
      $unset: { lockUntil: 1 }
    });
  }
  
  // Sinon, incrémenter les tentatives
  const updates = { $inc: { loginAttempts: 1 } };
  
  // Verrouiller le compte après 5 tentatives échouées pendant 1 heure
  if (this.loginAttempts + 1 >= 5) {
    updates.$set = {
      lockUntil: Date.now() + 60 * 60 * 1000 // 1 heure
    };
  }
  
  return await this.updateOne(updates);
};

// Réinitialiser les tentatives de connexion après une connexion réussie
userSchema.methods.resetLoginAttempts = function() {
  return this.updateOne({
    $set: { loginAttempts: 0 },
    $unset: { lockUntil: 1 }
  });
};

// Index pour améliorer les performances
userSchema.index({ email: 1 });
userSchema.index({ 'adresse.ville': 1 });
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });

// Créer l'administrateur par défaut
userSchema.statics.createDefaultAdmin = async function() {
  try {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@guineeavicole.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@1234';
    
    const adminExists = await this.findOne({ email: adminEmail });
    if (!adminExists) {
      const admin = new this({
        nom: 'Admin',
        prenom: 'Système',
        email: adminEmail,
        telephone: '+224000000000',
        adresse: 'Siège social, 000 Conakry, Guinée',
        password: adminPassword,
        role: 'admin',
        isVerified: true,
        preferences: {
          notifications: {
            email: true,
            sms: false,
            newsletter: true
          },
          theme: 'light',
          language: 'fr'
        }
      });
      
      await admin.save();
      console.log('✅ Compte administrateur créé avec succès');
    }
  } catch (error) {
    console.error('Erreur lors de la création de l\'administrateur:', error);
  }
};

const User = mongoose.model('User', userSchema);

// Créer l'administrateur au démarrage
User.createDefaultAdmin();

module.exports = User;
