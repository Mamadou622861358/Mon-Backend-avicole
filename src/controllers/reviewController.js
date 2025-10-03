const Review = require('../models/Review');
const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const { publishNotification } = require('../services/notificationService');

/**
 * @desc    Créer un nouvel avis
 * @route   POST /api/reviews
 * @access  Privé (utilisateurs authentifiés)
 */
const createReview = async (req, res) => {
  // Validation des données
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { target, targetModel, rating, title, comment, photos = [] } = req.body;
  const userId = req.user.id;

  try {
    // Valider le modèle cible
    if (!['Product', 'Farm'].includes(targetModel)) {
      return res.status(400).json({ success: false, message: 'Modèle cible invalide. Doit être "Product" ou "Farm"' });
    }
    // Valider l'identifiant cible
    if (!mongoose.Types.ObjectId.isValid(target)) {
      return res.status(400).json({ success: false, message: 'Target ID invalide' });
    }
    // Vérifier que la cible existe
    let TargetModel;
    try {
      TargetModel = mongoose.model(targetModel);
    } catch (e) {
      return res.status(400).json({ success: false, message: 'Modèle cible inconnu' });
    }
    const targetExists = await TargetModel.exists({ _id: target });
    
    if (!targetExists) {
      return res.status(404).json({
        success: false,
        message: `${targetModel} non trouvé`
      });
    }

    // Vérifier si l'utilisateur a déjà laissé un avis pour cette cible
    const existingReview = await Review.findOne({
      target,
      targetModel,
      author: userId
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'Vous avez déjà laissé un avis pour ce produit/ferme'
      });
    }

    // Vérifier que l'utilisateur a effectivement acheté le produit/commandé à la ferme
    // (à implémenter selon la logique métier)
    const hasPurchased = await checkUserPurchase(userId, target, targetModel);
    
    if (!hasPurchased) {
      return res.status(403).json({
        success: false,
        message: 'Vous devez avoir acheté ce produit/commandé à cette ferme pour laisser un avis'
      });
    }

    // Créer l'avis
    const review = new Review({
      target,
      targetModel,
      author: userId,
      rating,
      title,
      comment,
      photos,
      status: 'pending', // En attente de modération
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    await review.save();
    
    // Peupler les informations de l'auteur pour la réponse
    await review.populate('author', 'name photo');
    
    // Notifier l'administrateur pour modération
    await notifyAdminForReviewModeration(review);
    
    // Notifier le vendeur/fermier
    await notifySellerAboutReview(review);

    res.status(201).json({
      success: true,
      data: review,
      message: 'Votre avis a été soumis avec succès et est en attente de modération.'
    });
  } catch (error) {
    console.error('Erreur lors de la création de l\'avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la création de l\'avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Récupérer les avis approuvés pour une cible (produit/ferme)
 * @route   GET /api/reviews/target/:targetId
 * @access  Public
 */
const getReviewsByTarget = async (req, res) => {
  try {
    const { targetId } = req.params;
    const { 
      page = 1, 
      limit = 10, 
      sortBy = 'createdAt', 
      sortOrder = 'desc',
      minRating,
      maxRating,
      hasPhotos,
      targetModel
    } = req.query;
    
    // Validation du modèle cible
    if (!['Product', 'Farm'].includes(targetModel)) {
      return res.status(400).json({
        success: false,
        message: 'Modèle cible invalide. Doit être "Product" ou "Farm"'
      });
    }
    // Validation de l'identifiant cible
    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({
        success: false,
        message: 'Target ID invalide'
      });
    }
    
    // Construction de la requête
    const isAdmin = req.user && (req.user.role === 'admin');
    const includeAll = String(req.query.includeAll || '').toLowerCase() === 'true';
    const query = { 
      target: targetId, 
      targetModel,
      ...(isAdmin && includeAll ? {} : { status: 'approved' })
    };
    
    // Filtres optionnels
    if (minRating) {
      query.rating = { $gte: parseInt(minRating) };
    }
    
    if (maxRating) {
      query.rating = query.rating || {};
      query.rating.$lte = parseInt(maxRating);
    }
    
    if (hasPhotos === 'true') {
      query.photos = { $exists: true, $not: { $size: 0 } };
    }
    
    // Options de tri
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;
    
    // Pagination
    const options = {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      sort: sortOptions,
      populate: [
        { path: 'author', select: 'name photo' },
        { 
          path: 'sellerReply.repliedBy',
          select: 'name photo',
          model: 'User'
        }
      ]
    };
    
    // Exécution de la requête
    const reviews = await Review.paginate(query, options);
    
    // Calculer la distribution des notes
    const ratingStats = await Review.aggregate([
      {
        $match: { 
          target: new mongoose.Types.ObjectId(targetId),
          targetModel,
          ...(isAdmin && includeAll ? {} : { status: 'approved' })
        }
      },
      {
        $group: {
          _id: '$rating',
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    // Formater la distribution des notes
    const ratingDistribution = {};
    for (let i = 1; i <= 5; i++) {
      const stat = ratingStats.find(s => s._id === i);
      ratingDistribution[i] = stat ? stat.count : 0;
    }
    
    // Calculer la note moyenne
    const averageRating = reviews.docs.length > 0
      ? reviews.docs.reduce((sum, review) => sum + review.rating, 0) / reviews.docs.length
      : 0;
    
    res.status(200).json({
      success: true,
      data: {
        reviews: reviews.docs,
        pagination: {
          total: reviews.totalDocs,
          pages: reviews.totalPages,
          page: reviews.page,
          limit: reviews.limit,
          hasNext: reviews.hasNextPage,
          hasPrev: reviews.hasPrevPage
        },
        stats: {
          averageRating: parseFloat(averageRating.toFixed(1)),
          totalReviews: reviews.totalDocs,
          ratingDistribution
        }
      }
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la récupération des avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Mettre à jour un avis existant
 * @route   PUT /api/reviews/:id
 * @access  Privé (auteur de l'avis ou admin)
 */
const updateReview = async (req, res) => {
  const { id } = req.params;
  const { rating, title, comment, photos } = req.body;
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  try {
    const review = await Review.findById(id);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Avis non trouvé'
      });
    }
    
    // Vérifier les autorisations
    if (!isAdmin && !review.author.equals(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à modifier cet avis'
      });
    }
    
    // Mettre à jour les champs modifiables
    if (rating !== undefined) review.rating = rating;
    if (title !== undefined) review.title = title;
    if (comment !== undefined) review.comment = comment;
    if (photos !== undefined) review.photos = photos;
    
    // Si l'admin met à jour, marquer comme approuvé
    if (isAdmin && review.status === 'pending') {
      review.status = 'approved';
    }
    
    await review.save();
    
    // Peupler les informations de l'auteur pour la réponse
    await review.populate('author', 'name photo');
    
    res.status(200).json({
      success: true,
      data: review,
      message: 'Avis mis à jour avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour de l\'avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la mise à jour de l\'avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Supprimer un avis
 * @route   DELETE /api/reviews/:id
 * @access  Privé (auteur de l'avis ou admin)
 */
const deleteReview = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  try {
    const review = await Review.findById(id);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Avis non trouvé'
      });
    }
    
    // Vérifier les autorisations
    if (!isAdmin && !review.author.equals(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à supprimer cet avis'
      });
    }
    
    // Sauvegarder les références avant suppression
    const { target, targetModel } = review;
    
    // Supprimer l'avis
    await review.remove();
    
    // Recalculer les statistiques de la cible
    await Review.calculateAverageRating(target, targetModel);
    
    res.status(200).json({
      success: true,
      message: 'Avis supprimé avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la suppression de l\'avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Répondre à un avis (pour le vendeur/fermier)
 * @route   POST /api/reviews/:id/reply
 * @access  Privé (vendeur/fermier ou admin)
 */
const replyToReview = async (req, res) => {
  const { id } = req.params;
  const { text } = req.body;
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  try {
    const review = await Review.findById(id).populate('target', 'seller');
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Avis non trouvé'
      });
    }
    
    // Vérifier que l'utilisateur est le vendeur ou un admin
    if (!isAdmin && (!review.target.seller || !review.target.seller.equals(userId))) {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à répondre à cet avis'
      });
    }
    
    // Ajouter ou mettre à jour la réponse
    review.sellerReply = {
      text,
      repliedAt: new Date(),
      repliedBy: userId
    };
    
    await review.save();
    
    // Peupler les informations de l'auteur et de la réponse
    await review.populate([
      { path: 'author', select: 'name' },
      { path: 'sellerReply.repliedBy', select: 'name photo' }
    ]);
    
    // Notifier l'auteur de l'avis de la réponse
    await notifyUserAboutReply(review);
    
    res.status(200).json({
      success: true,
      data: review,
      message: 'Réponse ajoutée avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de l\'ajout de la réponse:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de l\'ajout de la réponse',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Signaler un avis
 * @route   POST /api/reviews/:id/flag
 * @access  Privé (utilisateurs authentifiés)
 */
const flagReview = async (req, res) => {
  const { id } = req.params;
  const { type, reason = '' } = req.body;
  const userId = req.user.id;

  try {
    const review = await Review.findById(id);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Avis non trouvé'
      });
    }
    
    // Vérifier que l'utilisateur n'est pas l'auteur de l'avis
    if (review.author.equals(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Vous ne pouvez pas signaler votre propre avis'
      });
    }
    
    // Vérifier si l'utilisateur a déjà signalé cet avis
    const existingFlagIndex = review.flags.findIndex(flag => 
      flag.reportedBy.equals(userId) && flag.status === 'pending'
    );
    
    if (existingFlagIndex >= 0) {
      // Mettre à jour le signalement existant
      review.flags[existingFlagIndex] = {
        type,
        reason,
        reportedBy: userId,
        reportedAt: new Date(),
        status: 'pending'
      };
    } else {
      // Ajouter un nouveau signalement
      review.flags.push({
        type,
        reason,
        reportedBy: userId,
        reportedAt: new Date(),
        status: 'pending'
      });
    }
    
    await review.save();
    
    // Si le nombre de signalements dépasse un seuil, marquer pour modération
    const pendingFlags = review.flags.filter(f => f.status === 'pending').length;
    if (pendingFlags >= 3) {
      review.status = 'pending';
      await review.save();
      
      // Notifier les modérateurs
      await notifyModeratorsAboutFlaggedReview(review);
    }
    
    res.status(200).json({
      success: true,
      message: 'Avis signalé avec succès',
      data: {
        reviewId: review._id,
        status: review.status,
        flagCount: pendingFlags
      }
    });
  } catch (error) {
    console.error('Erreur lors du signalement de l\'avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors du signalement de l\'avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Marquer un avis comme utile ou non
 * @route   POST /api/reviews/:id/helpful
 * @access  Privé (utilisateurs authentifiés)
 */
const markReviewHelpful = async (req, res) => {
  const { id } = req.params;
  const { isHelpful = true } = req.body;
  const userId = req.user.id;

  try {
    const review = await Review.findById(id);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Avis non trouvé'
      });
    }
    
    // Vérifier que l'utilisateur n'est pas l'auteur de l'avis
    if (review.author.equals(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Vous ne pouvez pas évaluer votre propre avis'
      });
    }
    
    // Mettre à jour le vote
    const result = await review.markHelpful(userId, isHelpful);
    
    res.status(200).json({
      success: true,
      data: {
        reviewId: review._id,
        helpfulCount: review.helpfulCount,
        unhelpfulCount: review.unhelpfulCount,
        ...result
      },
      message: `Avis marqué comme ${isHelpful ? 'utile' : 'peu utile'} avec succès`
    });
  } catch (error) {
    console.error('Erreur lors de l\'évaluation de l\'avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de l\'évaluation de l\'avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Fonctions utilitaires

/**
 * Vérifie si un utilisateur a effectivement acheté un produit/commandé à une ferme
 * @param {string} userId - ID de l'utilisateur
 * @param {string} targetId - ID du produit/ferme
 * @param {string} targetModel - Modèle cible ('Product' ou 'Farm')
 * @returns {Promise<boolean>} - True si l'utilisateur a effectué un achat/commande
 */
async function checkUserPurchase(userId, targetId, targetModel) {
  // Implémentation à adapter selon la logique métier
  // Par exemple, vérifier dans les commandes passées
  
  // Pour l'instant, on retourne true pour les tests
  return true;
  
  /* Exemple d'implémentation réelle :
  const order = await Order.findOne({
    user: userId,
    status: 'delivered',
    items: {
      $elemMatch: {
        [targetModel === 'Product' ? 'product' : 'farm']: targetId
      }
    }
  });
  
  return !!order;
  */
}

/**
 * Notifie l'administrateur d'un nouvel avis à modérer
 * @param {Object} review - L'avis à modérer
 */
async function notifyAdminForReviewModeration(review) {
  try {
    const message = `Nouvel avis en attente de modération : ${review.title}`;
    
    await publishNotification({
      recipient: await getAdminUserId(), // Fonction à implémenter pour obtenir l'ID d'un admin
      type: 'review_pending',
      title: 'Avis en attente de modération',
      message,
      data: {
        reviewId: review._id,
        targetId: review.target,
        targetModel: review.targetModel,
        authorId: review.author
      },
      actionUrl: `/admin/reviews/${review._id}`
    });
  } catch (error) {
    console.error('Erreur lors de la notification à l\'admin:', error);
  }
}

/**
 * Notifie le vendeur/fermier d'un nouvel avis
 * @param {Object} review - L'avis posté
 */
async function notifySellerAboutReview(review) {
  try {
    // Récupérer les informations du vendeur/fermier
    const TargetModel = mongoose.model(review.targetModel);
    const target = await TargetModel.findById(review.target).populate('seller', 'email name');
    
    if (!target || !target.seller) return;
    
    const message = `Vous avez reçu un nouvel avis ${review.rating} étoiles : "${review.title}"`;
    
    await publishNotification({
      recipient: target.seller._id,
      type: 'new_review',
      title: 'Nouvel avis reçu',
      message,
      data: {
        reviewId: review._id,
        rating: review.rating,
        targetId: review.target,
        targetModel: review.targetModel,
        targetName: target.name || target.title
      },
      actionUrl: `/${review.targetModel.toLowerCase()}s/${review.target}`
    });
  } catch (error) {
    console.error('Erreur lors de la notification au vendeur:', error);
  }
}

/**
 * Notifie l'auteur d'un avis d'une réponse du vendeur
 * @param {Object} review - L'avis avec la réponse du vendeur
 */
async function notifyUserAboutReply(review) {
  try {
    const message = `Le vendeur a répondu à votre avis : "${review.sellerReply.text.substring(0, 50)}..."`;
    
    await publishNotification({
      recipient: review.author,
      type: 'review_reply',
      title: 'Réponse à votre avis',
      message,
      data: {
        reviewId: review._id,
        targetId: review.target,
        targetModel: review.targetModel,
        sellerId: review.sellerReply.repliedBy
      },
      actionUrl: `/${review.targetModel.toLowerCase()}s/${review.target}#review-${review._id}`
    });
  } catch (error) {
    console.error('Erreur lors de la notification à l\'auteur de l\'avis:', error);
  }
}

/**
 * Notifie les modérateurs d'un avis signalé
 * @param {Object} review - L'avis signalé
 */
async function notifyModeratorsAboutFlaggedReview(review) {
  try {
    // Récupérer la liste des modérateurs
    const moderators = await mongoose.model('User').find({
      role: { $in: ['admin', 'moderator'] }
    }, '_id');
    
    if (!moderators.length) return;
    
    const message = `Un avis a été signalé et nécessite une modération : "${review.title}"`;
    
    // Notifier chaque modérateur
    await Promise.all(moderators.map(moderator => 
      publishNotification({
        recipient: moderator._id,
        type: 'review_flagged',
        title: 'Avis signalé',
        message,
        data: {
          reviewId: review._id,
          targetId: review.target,
          targetModel: review.targetModel,
          flagCount: review.flags.filter(f => f.status === 'pending').length
        },
        actionUrl: `/admin/reviews/${review._id}`
      })
    ));
  } catch (error) {
    console.error('Erreur lors de la notification aux modérateurs:', error);
  }
}

/**
 * @desc    Récupérer tous les avis (pour l'administration)
 * @route   GET /api/reviews
 * @access  Privé (admin)
 */
const getAllReviews = async (req, res) => {
  try {
    const {
      status,
      targetModel,
      minRating,
      maxRating,
      hasPhotos,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;
    
    // Construction de la requête
    const query = {};
    
    if (status) query.status = status;
    if (targetModel) query.targetModel = targetModel;
    
    // Filtres optionnels
    if (minRating || maxRating) {
      query.rating = {};
      if (minRating) query.rating.$gte = parseInt(minRating);
      if (maxRating) query.rating.$lte = parseInt(maxRating);
    }
    
    if (hasPhotos === 'true') {
      query.photos = { $exists: true, $not: { $size: 0 } };
    }
    
    // Options de tri
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;
    
    // Options de pagination
    const options = {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      sort: sortOptions,
      populate: [
        { path: 'author', select: 'name email photo' },
        { 
          path: 'target',
          select: 'name title seller',
          populate: {
            path: 'seller',
            select: 'name email'
          }
        },
        { 
          path: 'sellerReply.repliedBy',
          select: 'name photo',
          model: 'User'
        }
      ]
    };
    
    // Exécution de la requête
    const reviews = await Review.paginate(query, options);
    
    res.status(200).json({
      success: true,
      count: reviews.totalDocs,
      pagination: {
        page: reviews.page,
        pages: reviews.totalPages,
        limit: reviews.limit,
        total: reviews.totalDocs
      },
      data: reviews.docs
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des avis (admin):', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la récupération des avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Récupérer un avis par son ID (pour l'administration)
 * @route   GET /api/reviews/:id
 * @access  Privé (admin)
 */
const getReviewById = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id)
      .populate('author', 'name email photo')
      .populate({
        path: 'target',
        select: 'name title seller',
        populate: {
          path: 'seller',
          select: 'name email'
        }
      })
      .populate('sellerReply.repliedBy', 'name photo')
      .populate('flags.reportedBy', 'name email');
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Avis non trouvé'
      });
    }
    
    res.status(200).json({
      success: true,
      data: review
    });
  } catch (error) {
    console.error('Erreur lors de la récupération de l\'avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la récupération de l\'avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Mettre à jour le statut d'un avis (pour la modération)
 * @route   PUT /api/reviews/:id/status
 * @access  Privé (admin)
 */
const updateReviewStatus = async (req, res) => {
  try {
    const { status, reason } = req.body;
    const { id } = req.params;
    
    const review = await Review.findById(id);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Avis non trouvé'
      });
    }
    
    // Mettre à jour le statut
    review.status = status;
    
    // Si l'avis est rejeté, enregistrer la raison
    if (status === 'rejected') {
      review.rejectionReason = reason;
      
      // Notifier l'auteur du rejet
      await notifyUserAboutReviewStatus(review, 'rejected', reason);
    } else if (status === 'approved' && review.status === 'pending') {
      // Notifier l'auteur de l'approbation
      await notifyUserAboutReviewStatus(review, 'approved');
    }
    
    // Si l'avis est approuvé, marquer tous les signalements comme traités
    if (status === 'approved') {
      review.flags.forEach(flag => {
        if (flag.status === 'pending') {
          flag.status = 'reviewed';
        }
      });
    }
    
    await review.save();
    
    res.status(200).json({
      success: true,
      data: review,
      message: `L'avis a été marqué comme ${status} avec succès`
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour du statut de l\'avis:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la mise à jour du statut de l\'avis',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Récupérer un résumé des signalements (pour le tableau de bord admin)
 * @route   GET /api/reviews/flags/summary
 * @access  Privé (admin)
 */
const getFlagSummary = async (req, res) => {
  try {
    const summary = await Review.aggregate([
      // Filtrer les avis avec des signalements
      { $match: { 'flags.0': { $exists: true } } },
      // Déplier les signalements
      { $unwind: '$flags' },
      // Filtrer uniquement les signalements en attente
      { $match: { 'flags.status': 'pending' } },
      // Grouper par type de signalement
      {
        $group: {
          _id: '$flags.type',
          count: { $sum: 1 },
          reviews: {
            $push: {
              reviewId: '$_id',
              title: '$title',
              rating: '$rating',
              status: '$status',
              target: '$target',
              targetModel: '$targetModel',
              flagReason: '$flags.reason',
              reportedBy: '$flags.reportedBy',
              reportedAt: '$flags.reportedAt'
            }
          }
        }
      },
      // Trier par nombre décroissant
      { $sort: { count: -1 } }
    ]);
    
    // Calculer le nombre total de signalements
    const totalFlags = summary.reduce((sum, item) => sum + item.count, 0);
    
    res.status(200).json({
      success: true,
      data: {
        totalFlags,
        byType: summary
      }
    });
  } catch (error) {
    console.error('Erreur lors de la récupération du résumé des signalements:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de la récupération du résumé des signalements',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Fonction utilitaire pour notifier un utilisateur du statut de son avis
async function notifyUserAboutReviewStatus(review, status, reason = null) {
  try {
    const user = await mongoose.model('User').findById(review.author);
    if (!user) return;
    
    const statusMessages = {
      'approved': 'Votre avis a été approuvé et est maintenant visible par tous les utilisateurs.',
      'rejected': `Votre avis a été rejeté pour la raison suivante : ${reason || 'Non spécifiée'}`,
      'pending': 'Votre avis est en attente de modération.'
    };
    
    const message = statusMessages[status] || 'Le statut de votre avis a été mis à jour.';
    
    await publishNotification({
      recipient: review.author,
      type: `review_${status}`,
      title: `Votre avis a été ${status === 'approved' ? 'approuvé' : 'rejeté'}`,
      message,
      data: {
        reviewId: review._id,
        targetId: review.target,
        targetModel: review.targetModel,
        status
      },
      actionUrl: `/${review.targetModel.toLowerCase()}s/${review.target}`
    });
  } catch (error) {
    console.error('Erreur lors de la notification du statut de l\'avis:', error);
  }
}

module.exports = {
  createReview,
  getReviewsByTarget,
  updateReview,
  deleteReview,
  replyToReview,
  flagReview,
  markReviewHelpful,
  getAllReviews,
  getReviewById,
  updateReviewStatus,
  getFlagSummary
};
