const mongoose = require('mongoose');

const systemConfigSchema = new mongoose.Schema(
  {
    // Configuration générale du site
    siteName: {
      type: String,
      default: 'GuinéeAvicole',
      required: true,
      trim: true
    },
    
    siteDescription: {
      type: String,
      default: 'Plateforme de commerce avicole en Guinée',
      trim: true
    },
    
    siteLogo: {
      type: String,
      default: '/assets/logo.png'
    },
    
    // Configuration monétaire
    currency: {
      type: String,
      default: 'GNF',
      enum: ['GNF', 'USD', 'EUR'],
      required: true
    },
    
    currencySymbol: {
      type: String,
      default: 'GNF'
    },
    
    // Configuration des taxes
    taxRate: {
      type: Number,
      default: 0.18,
      min: 0,
      max: 1
    },
    
    taxIncluded: {
      type: Boolean,
      default: false
    },
    
    // Configuration de livraison
    shippingRates: {
      conakry: {
        type: Number,
        default: 25000
      },
      regions: {
        type: Number,
        default: 50000
      },
      freeShippingThreshold: {
        type: Number,
        default: 500000
      }
    },
    
    // Configuration des commandes
    orderSettings: {
      autoConfirmOrders: {
        type: Boolean,
        default: false
      },
      orderExpirationHours: {
        type: Number,
        default: 24
      },
      allowCancellation: {
        type: Boolean,
        default: true
      },
      cancellationDeadlineHours: {
        type: Number,
        default: 2
      }
    },
    
    // Configuration des paiements
    paymentMethods: {
      cod: {
        enabled: {
          type: Boolean,
          default: true
        },
        name: {
          type: String,
          default: 'Paiement à la livraison'
        }
      },
      om: {
        enabled: {
          type: Boolean,
          default: true
        },
        name: {
          type: String,
          default: 'Orange Money'
        }
      },
      mobileMoneyMTN: {
        enabled: {
          type: Boolean,
          default: true
        },
        name: {
          type: String,
          default: 'MTN Mobile Money'
        }
      },
      bankTransfer: {
        enabled: {
          type: Boolean,
          default: true
        },
        name: {
          type: String,
          default: 'Virement bancaire'
        }
      }
    },
    
    // Configuration des notifications
    notifications: {
      emailNotifications: {
        type: Boolean,
        default: true
      },
      smsNotifications: {
        type: Boolean,
        default: false
      },
      pushNotifications: {
        type: Boolean,
        default: true
      },
      adminEmailAlerts: {
        type: Boolean,
        default: true
      }
    },
    
    // Configuration de sécurité
    security: {
      maxLoginAttempts: {
        type: Number,
        default: 5
      },
      lockoutDurationMinutes: {
        type: Number,
        default: 30
      },
      passwordMinLength: {
        type: Number,
        default: 8
      },
      requireEmailVerification: {
        type: Boolean,
        default: true
      },
      twoFactorAuth: {
        type: Boolean,
        default: false
      }
    },
    
    // Configuration des uploads
    uploads: {
      maxFileSize: {
        type: Number,
        default: 5242880 // 5MB
      },
      allowedImageTypes: {
        type: [String],
        default: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
      },
      allowedDocumentTypes: {
        type: [String],
        default: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
      }
    },
    
    // Configuration du système
    system: {
      maintenanceMode: {
        type: Boolean,
        default: false
      },
      maintenanceMessage: {
        type: String,
        default: 'Le site est en maintenance. Veuillez réessayer plus tard.'
      },
      registrationEnabled: {
        type: Boolean,
        default: true
      },
      guestCheckout: {
        type: Boolean,
        default: false
      },
      multiLanguage: {
        type: Boolean,
        default: false
      },
      defaultLanguage: {
        type: String,
        default: 'fr'
      }
    },
    
    // Configuration SEO
    seo: {
      metaTitle: {
        type: String,
        default: 'GuinéeAvicole - Commerce Avicole en Guinée'
      },
      metaDescription: {
        type: String,
        default: 'Plateforme de commerce avicole en Guinée. Achetez et vendez œufs, poulets, poussins et équipements avicoles.'
      },
      metaKeywords: {
        type: String,
        default: 'aviculture, guinée, œufs, poulets, poussins, commerce'
      },
      googleAnalyticsId: {
        type: String,
        default: ''
      },
      facebookPixelId: {
        type: String,
        default: ''
      }
    },
    
    // Configuration des réseaux sociaux
    socialMedia: {
      facebook: {
        type: String,
        default: ''
      },
      twitter: {
        type: String,
        default: ''
      },
      instagram: {
        type: String,
        default: ''
      },
      linkedin: {
        type: String,
        default: ''
      },
      whatsapp: {
        type: String,
        default: ''
      }
    },
    
    // Configuration de contact
    contact: {
      email: {
        type: String,
        default: 'contact@guineeavicole.com'
      },
      phone: {
        type: String,
        default: '+224 622 000 000'
      },
      address: {
        type: String,
        default: 'Conakry, Guinée'
      },
      supportHours: {
        type: String,
        default: 'Lundi - Vendredi: 8h00 - 18h00'
      }
    },
    
    // Configuration des limites
    limits: {
      maxProductsPerUser: {
        type: Number,
        default: 100
      },
      maxImagesPerProduct: {
        type: Number,
        default: 10
      },
      maxOrderItemsPerOrder: {
        type: Number,
        default: 50
      },
      maxReviewsPerProduct: {
        type: Number,
        default: 1000
      }
    },
    
    // Configuration des features
    features: {
      enableReviews: {
        type: Boolean,
        default: true
      },
      enableChat: {
        type: Boolean,
        default: true
      },
      enableFarms: {
        type: Boolean,
        default: true
      },
      enableServices: {
        type: Boolean,
        default: true
      },
      enableForums: {
        type: Boolean,
        default: true
      },
      enableWishlist: {
        type: Boolean,
        default: true
      },
      enableCompare: {
        type: Boolean,
        default: true
      }
    },
    
    // Dernière mise à jour
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Index pour les requêtes fréquentes
systemConfigSchema.index({ 'system.maintenanceMode': 1 });
systemConfigSchema.index({ 'system.registrationEnabled': 1 });

// Méthode pour obtenir la configuration complète
systemConfigSchema.statics.getConfig = async function() {
  let config = await this.findOne();
  
  if (!config) {
    // Créer une configuration par défaut si elle n'existe pas
    config = new this({});
    await config.save();
  }
  
  return config;
};

// Méthode pour mettre à jour la configuration
systemConfigSchema.statics.updateConfig = async function(updates, userId) {
  let config = await this.findOne();
  
  if (!config) {
    config = new this(updates);
  } else {
    Object.assign(config, updates);
  }
  
  config.lastUpdatedBy = userId;
  await config.save();
  
  return config;
};

// Méthode pour vérifier si une fonctionnalité est activée
systemConfigSchema.methods.isFeatureEnabled = function(featureName) {
  return this.features[featureName] || false;
};

// Méthode pour vérifier si le site est en maintenance
systemConfigSchema.methods.isInMaintenance = function() {
  return this.system.maintenanceMode || false;
};

// Méthode pour obtenir les taux de livraison
systemConfigSchema.methods.getShippingRate = function(city, orderTotal = 0) {
  const rates = this.shippingRates;
  
  // Livraison gratuite si le seuil est atteint
  if (orderTotal >= rates.freeShippingThreshold) {
    return 0;
  }
  
  // Taux pour Conakry
  if (city.toLowerCase() === 'conakry') {
    return rates.conakry;
  }
  
  // Taux pour les autres régions
  return rates.regions;
};

// Méthode pour calculer les taxes
systemConfigSchema.methods.calculateTax = function(amount) {
  if (!this.taxRate) return 0;
  
  if (this.taxIncluded) {
    // Taxe incluse dans le prix
    return (amount * this.taxRate) / (1 + this.taxRate);
  } else {
    // Taxe à ajouter au prix
    return amount * this.taxRate;
  }
};

// Virtual pour obtenir le nom complet du site avec description
systemConfigSchema.virtual('fullSiteName').get(function() {
  return `${this.siteName} - ${this.siteDescription}`;
});

// Middleware pour valider les mises à jour
systemConfigSchema.pre('save', function(next) {
  // Valider que les taux de taxe sont dans la bonne plage
  if (this.taxRate < 0 || this.taxRate > 1) {
    return next(new Error('Le taux de taxe doit être entre 0 et 1'));
  }
  
  // Valider que les montants de livraison sont positifs
  if (this.shippingRates.conakry < 0 || this.shippingRates.regions < 0) {
    return next(new Error('Les tarifs de livraison ne peuvent pas être négatifs'));
  }
  
  next();
});

const SystemConfig = mongoose.model('SystemConfig', systemConfigSchema);

module.exports = SystemConfig;
