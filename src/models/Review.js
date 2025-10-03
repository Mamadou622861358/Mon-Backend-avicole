const mongoose = require('mongoose');
const mongoosePaginate = require('mongoose-paginate-v2');

const reviewSchema = new mongoose.Schema({
  // Produit ou ferme évalué(e)
  target: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'targetModel',
    required: [true, 'La cible de l\'avis est requise'],
    index: true
  },
  
  // Modèle cible (Product ou Farm)
  targetModel: {
    type: String,
    required: [true, 'Le modèle cible est requis'],
    enum: ['Product', 'Farm'],
    index: true
  },
  
  // Auteur de l'avis
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'L\'auteur de l\'avis est requis'],
    index: true
  },
  
  // Note (1 à 5 étoiles)
  rating: {
    type: Number,
    required: [true, 'La note est requise'],
    min: [1, 'La note minimale est de 1'],
    max: [5, 'La note maximale est de 5'],
    set: (val) => Math.round(val * 2) / 2 // Permet les demi-étoiles (0.5)
  },
  
  // Titre de l'avis
  title: {
    type: String,
    required: [true, 'Le titre est requis'],
    trim: true,
    maxlength: [100, 'Le titre ne peut pas dépasser 100 caractères']
  },
  
  // Commentaire
  comment: {
    type: String,
    required: [true, 'Le commentaire est requis'],
    trim: true,
    maxlength: [2000, 'Le commentaire ne peut pas dépasser 2000 caractères']
  },
  
  // Photos associées à l'avis
  photos: [{
    type: String,
    trim: true
  }],
  
  // Réponse du vendeur/fermier
  sellerReply: {
    text: {
      type: String,
      trim: true,
      maxlength: [1000, 'La réponse ne peut pas dépasser 1000 caractères']
    },
    repliedAt: {
      type: Date
    },
    repliedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  
  // Statut de l'avis
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true
  },
  
  // Métadonnées
  metadata: {
    type: Map,
    of: String,
    default: {}
  },
  
  // Marqueurs de modération
  isFeatured: {
    type: Boolean,
    default: false
  },
  
  // Drapeaux de signalement
  flags: [{
    type: {
      type: String,
      enum: ['spam', 'inappropriate', 'fake', 'other'],
      required: true
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reportedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'dismissed'],
      default: 'pending'
    }
  }],
  
  // Statistiques d'utilité
  helpfulCount: {
    type: Number,
    default: 0,
    min: 0
  },
  
  unhelpfulCount: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Données de suivi
  ipAddress: {
    type: String,
    trim: true
  },
  
  userAgent: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index pour les requêtes fréquentes
reviewSchema.index({ target: 1, targetModel: 1, status: 1 });
reviewSchema.index({ author: 1, target: 1 }, { unique: true });
reviewSchema.index({ rating: 1, status: 1 });
reviewSchema.index({ createdAt: -1 });

// Plugin de pagination
reviewSchema.plugin(mongoosePaginate);

// Méthode pour calculer la note moyenne d'une cible
reviewSchema.statics.calculateAverageRating = async function(targetId, targetModel) {
  const stats = await this.aggregate([
    {
      $match: {
        target: targetId,
        targetModel: targetModel,
        status: 'approved'
      }
    },
    {
      $group: {
        _id: '$target',
        averageRating: { $avg: '$rating' },
        numberOfReviews: { $sum: 1 },
        ratings: {
          $push: '$rating'
        }
      }
    }
  ]);

  if (stats.length > 0) {
    const { averageRating, numberOfReviews, ratings } = stats[0];
    
    // Compter le nombre d'occurrences pour chaque note
    const ratingCounts = ratings.reduce((acc, rating) => {
      acc[rating] = (acc[rating] || 0) + 1;
      return acc;
    }, {});
    
    // Créer un objet avec le décompte pour chaque note (1-5)
    const ratingDistribution = {};
    for (let i = 1; i <= 5; i++) {
      ratingDistribution[i] = ratingCounts[i] || 0;
    }
    
    // Mettre à jour la cible avec les nouvelles statistiques
    const Target = mongoose.model(targetModel);
    const update = {};
    if (Target.schema.path('averageRating')) update.averageRating = parseFloat(averageRating.toFixed(1));
    if (Target.schema.path('reviewCount')) update.reviewCount = numberOfReviews;
    if (Target.schema.path('ratingDistribution')) update.ratingDistribution = ratingDistribution;
    if (Object.keys(update).length) {
      await Target.findByIdAndUpdate(targetId, update, { strict: false, runValidators: false });
    }
  } else {
    // Si aucun avis approuvé, réinitialiser les statistiques
    const Target = mongoose.model(targetModel);
    const reset = {};
    if (Target.schema.path('averageRating')) reset.averageRating = 0;
    if (Target.schema.path('reviewCount')) reset.reviewCount = 0;
    if (Target.schema.path('ratingDistribution')) reset.ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (Object.keys(reset).length) {
      await Target.findByIdAndUpdate(targetId, reset, { strict: false, runValidators: false });
    }
  }
};

// Middleware pour calculer la note moyenne après chaque sauvegarde
reviewSchema.post('save', async function() {
  await this.constructor.calculateAverageRating(this.target, this.targetModel);
});

// Middleware pour calculer la note moyenne après chaque suppression
reviewSchema.post('remove', async function() {
  await this.constructor.calculateAverageRating(this.target, this.targetModel);
});

// Méthode pour marquer un avis comme utile/non utile
reviewSchema.methods.markHelpful = async function(userId, isHelpful = true) {
  // Vérifier si l'utilisateur a déjà marqué cet avis
  const existingVote = this.helpfulVotes.find(vote => vote.user.equals(userId));
  
  if (existingVote) {
    // Si l'utilisateur change d'avis
    if (existingVote.isHelpful !== isHelpful) {
      existingVote.isHelpful = isHelpful;
      
      // Mettre à jour les compteurs
      if (isHelpful) {
        this.helpfulCount += 1;
        this.unhelpfulCount = Math.max(0, this.unhelpfulCount - 1);
      } else {
        this.unhelpfulCount += 1;
        this.helpfulCount = Math.max(0, this.helpfulCount - 1);
      }
      
      await this.save();
      return { changedVote: true };
    }
    
    // Si c'est le même vote, le retirer
    this.helpfulVotes = this.helpfulVotes.filter(vote => !vote.user.equals(userId));
    
    // Mettre à jour les compteurs
    if (isHelpful) {
      this.helpfulCount = Math.max(0, this.helpfulCount - 1);
    } else {
      this.unhelpfulCount = Math.max(0, this.unhelpfulCount - 1);
    }
    
    await this.save();
    return { removedVote: true };
  }
  
  // Ajouter un nouveau vote
  this.helpfulVotes.push({
    user: userId,
    isHelpful,
    votedAt: new Date()
  });
  
  // Mettre à jour les compteurs
  if (isHelpful) {
    this.helpfulCount += 1;
  } else {
    this.unhelpfulCount += 1;
  }
  
  await this.save();
  return { addedVote: true };
};

// Méthode pour signaler un avis
reviewSchema.methods.flag = async function(userId, type, reason = '') {
  // Vérifier si l'utilisateur a déjà signalé cet avis
  const existingFlag = this.flags.find(flag => 
    flag.reportedBy.equals(userId) && flag.status === 'pending'
  );
  
  if (existingFlag) {
    // Mettre à jour le signalement existant
    existingFlag.type = type;
    existingFlag.reason = reason;
    existingFlag.reportedAt = new Date();
  } else {
    // Ajouter un nouveau signalement
    this.flags.push({
      type,
      reason,
      reportedBy: userId,
      reportedAt: new Date(),
      status: 'pending'
    });
  }
  
  await this.save();
  
  // Si le nombre de signalements dépasse un seuil, marquer pour modération
  const pendingFlags = this.flags.filter(f => f.status === 'pending').length;
  if (pendingFlags >= 3) {
    this.status = 'pending';
    await this.save();
    
    // TODO: Notifier les modérateurs
  }
  
  return this;
};

// Méthode pour répondre à un avis (pour le vendeur/fermier)
reviewSchema.methods.reply = async function(userId, text) {
  // Vérifier que l'utilisateur est le propriétaire de la cible
  const target = await mongoose.model(this.targetModel).findById(this.target);
  
  if (!target) {
    throw new Error('Cible non trouvée');
  }
  
  // Vérifier que l'utilisateur est autorisé à répondre
  if (target.seller && !target.seller.equals(userId)) {
    throw new Error('Non autorisé à répondre à cet avis');
  }
  
  this.sellerReply = {
    text,
    repliedAt: new Date(),
    repliedBy: userId
  };
  
  await this.save();
  
  // TODO: Notifier l'auteur de l'avis de la réponse
  
  return this;
};

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;
