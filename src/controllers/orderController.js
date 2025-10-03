const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { validationResult } = require('express-validator');
const { sendOrderConfirmationEmail } = require('../services/emailService');
const { publishNotification } = require('../services/notificationService');

/**
 * @desc    Créer une nouvelle commande
 * @route   POST /api/orders
 * @access  Privé
 */
const createOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { items, paymentMethod, shippingAddress, billingAddress, notes } = req.body;
    const userId = req.user.id;

    // Validation des données
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ errors: errors.array() });
    }

    // Vérifier que le panier n'est pas vide
    if (!items || items.length === 0) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: 'Le panier est vide' });
    }

    // Vérifier la disponibilité des produits et calculer les totaux
    let subtotal = 0;
    const orderItems = [];
    
    for (const item of items) {
      const product = await Product.findById(item.productId).session(session);
      
      if (!product) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ message: `Produit non trouvé: ${item.productId}` });
      }

      if (product.stock < item.quantity) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ 
          message: `Stock insuffisant pour le produit: ${product.name}`,
          productId: product._id,
          availableStock: product.stock
        });
      }

      // Calculer le prix total pour cet article
      const itemTotal = product.price * item.quantity;
      
      // Ajouter au sous-total
      subtotal += itemTotal;
      
      // Ajouter l'article à la commande
      orderItems.push({
        product: product._id,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        totalPrice: itemTotal,
        image: product.images[0] || null
      });

      // Mettre à jour le stock du produit
      product.stock -= item.quantity;
      product.sold += item.quantity;
      await product.save({ session });
    }

    // Calculer les frais de livraison (simplifié)
    const shippingCost = subtotal > 100000 ? 0 : 15000; // Livraison gratuite pour les commandes > 100,000 GNF
    
    // Calculer la TVA (18%)
    const tax = subtotal * 0.18;
    
    // Calculer le montant total
    const totalAmount = subtotal + tax + shippingCost;

    // Créer la commande
    const order = new Order({
      customer: userId,
      items: orderItems,
      subtotal,
      tax,
      shippingCost,
      totalAmount,
      paymentMethod,
      shippingAddress: shippingAddress || req.user.shippingAddress,
      billingAddress: billingAddress || req.user.billingAddress || shippingAddress || req.user.shippingAddress,
      notes,
      status: 'pending',
      paymentStatus: paymentMethod === 'cod' ? 'pending' : 'paid'
    });

    // Générer le numéro de commande
    const count = await Order.countDocuments();
    order.orderNumber = `CMD-${Date.now()}-${count + 1}`;

    // Sauvegarder la commande
    await order.save({ session });

    // Mettre à jour l'historique des commandes de l'utilisateur
    await User.findByIdAndUpdate(
      userId,
      { 
        $push: { 
          orders: order._id,
          shippingAddresses: { $each: [order.shippingAddress], $position: 0, $slice: 5 }
        } 
      },
      { session, new: true }
    );

    // Envoyer un email de confirmation (asynchrone)
    try {
      await sendOrderConfirmationEmail(req.user, order);
    } catch (emailError) {
      console.error('Erreur lors de l\'envoi de l\'email de confirmation:', emailError);
      // Ne pas échouer la commande à cause d'une erreur d'email
    }

    // Publier une notification (si nécessaire)
    await publishNotification({
      type: 'order_created',
      recipient: userId,
      title: 'Commande confirmée',
      message: `Votre commande #${order.orderNumber} a été enregistrée avec succès.`,
      data: { orderId: order._id }
    });

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({
      success: true,
      data: order,
      message: 'Commande passée avec succès'
    });

  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error('Erreur lors de la création de la commande:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la création de la commande',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Obtenir les commandes de l'utilisateur connecté
 * @route   GET /api/orders/my-orders
 * @access  Privé
 */
const getMyOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const userId = req.user.id;
    
    const query = { customer: userId };
    
    // Filtrer par statut si fourni
    if (status) {
      query.status = status;
    }
    
    const options = {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      sort: { createdAt: -1 },
      populate: [
        { path: 'items.product', select: 'name images' },
        { path: 'deliveryPerson', select: 'name phone' }
      ]
    };
    
    const orders = await Order.paginate(query, options);
    
    res.status(200).json({
      success: true,
      data: orders
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des commandes:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des commandes',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Obtenir les détails d'une commande
 * @route   GET /api/orders/:id
 * @access  Privé
 */
const getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('customer', 'name email phone')
      .populate('items.product', 'name images')
      .populate('deliveryPerson', 'name phone');
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    // Vérifier que l'utilisateur est autorisé à voir cette commande
    if (order.customer._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à accéder à cette commande'
      });
    }
    
    res.status(200).json({
      success: true,
      data: order
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération de la commande:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de la commande',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Annuler une commande
 * @route   PUT /api/orders/:id/cancel
 * @access  Privé
 */
/**
 * @desc    Obtenir toutes les commandes (admin)
 * @route   GET /api/orders
 * @access  Privé/Admin
 */
const getAllOrders = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      status, 
      customer, 
      startDate, 
      endDate,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Construction de la requête
    const query = {};
    
    // Filtrage par statut
    if (status) {
      query.status = status;
    }
    
    // Filtrage par client
    if (customer) {
      query.customer = customer;
    }
    
    // Filtrage par date
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    // Options de pagination et tri
    const options = {
      page: parseInt(page, 10),
      limit: Math.min(parseInt(limit, 10), 100),
      sort: { [sortBy]: sortOrder === 'desc' ? -1 : 1 },
      populate: [
        { path: 'customer', select: 'name email' },
        { path: 'items.product', select: 'name images' }
      ]
    };

    // Exécution de la requête avec pagination
    const orders = await Order.paginate(query, options);

    res.status(200).json({
      success: true,
      count: orders.totalDocs,
      pagination: {
        total: orders.totalDocs,
        pages: orders.totalPages,
        page: orders.page,
        limit: orders.limit,
        hasNextPage: orders.hasNextPage,
        hasPrevPage: orders.hasPrevPage
      },
      data: orders.docs
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des commandes:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des commandes',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Annuler une commande
 * @route   PUT /api/orders/:id/cancel
 * @access  Privé
 */
const cancelOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { reason } = req.body;
    const order = await Order.findById(req.params.id).session(session);
    
    if (!order) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    // Vérifier que l'utilisateur est autorisé à annuler cette commande
    if (order.customer.toString() !== req.user.id && req.user.role !== 'admin') {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à annuler cette commande'
      });
    }
    
    // Vérifier si la commande peut être annulée
    if (['cancelled', 'delivered', 'shipped'].includes(order.status)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: `Impossible d'annuler une commande déjà ${order.status === 'cancelled' ? 'annulée' : 'expédiée ou livrée'}`
      });
    }
    
    // Restaurer le stock des produits
    for (const item of order.items) {
      await Product.findByIdAndUpdate(
        item.product,
        { $inc: { stock: item.quantity, sold: -item.quantity } },
        { session }
      );
    }
    
    // Mettre à jour le statut de la commande
    order.status = 'cancelled';
    order.cancellationReason = reason || 'Annulé par le client';
    order.cancelledAt = Date.now();
    
    if (order.paymentStatus === 'paid') {
      // Si le paiement a déjà été effectué, marquer pour remboursement
      order.paymentStatus = 'refund_pending';
      // TODO: Intégrer avec le système de remboursement
    }
    
    await order.save({ session });
    
    // Publier une notification
    if (req.user.role !== 'admin') {
      await publishNotification({
        type: 'order_cancelled',
        recipient: order.customer,
        title: 'Commande annulée',
        message: `Votre commande #${order.orderNumber} a été annulée.`,
        data: { orderId: order._id }
      });
    }
    
    await session.commitTransaction();
    session.endSession();
    
    res.status(200).json({
      success: true,
      message: 'Commande annulée avec succès',
      data: order
    });
    
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error('Erreur lors de l\'annulation de la commande:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'annulation de la commande',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Suivre une commande
 * @route   GET /api/orders/track/:orderNumber
 * @access  Public (mais vérification du propriétaire si connecté)
 */
/**
 * @desc    Mettre à jour le statut d'une commande (admin)
 * @route   PUT /api/orders/:id/status
 * @access  Privé/Admin
 */
const updateOrderStatus = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { status, trackingNumber, notes } = req.body;
    const { id } = req.params;
    
    // Vérifier que la commande existe
    const order = await Order.findById(id).session(session);
    if (!order) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    // Vérifier que le statut est valide
    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: 'Statut de commande invalide'
      });
    }
    
    // Mettre à jour le statut de la commande
    order.status = status;
    
    // Ajouter une entrée dans l'historique des statuts
    order.statusHistory.push({
      status,
      changedBy: req.user.id,
      notes: notes || `Statut mis à jour à ${status}`,
      timestamp: new Date()
    });
    
    // Mettre à jour le numéro de suivi si fourni
    if (trackingNumber) {
      order.trackingNumber = trackingNumber;
    }
    
    // Si la commande est annulée, restaurer le stock
    if (status === 'cancelled' && order.status !== 'cancelled') {
      for (const item of order.items) {
        await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: item.quantity, sold: -item.quantity } },
          { session }
        );
      }
    }
    
    // Si la commande est marquée comme livrée, mettre à jour la date de livraison
    if (status === 'delivered' && order.status !== 'delivered') {
      order.deliveredAt = new Date();
    }
    
    await order.save({ session });
    await session.commitTransaction();
    session.endSession();
    
    // Notifier le client du changement de statut
    await publishNotification({
      user: order.customer,
      title: 'Mise à jour de votre commande',
      message: `Le statut de votre commande #${order.orderNumber} a été mis à jour à: ${status}`,
      type: 'order_update',
      relatedId: order._id,
      data: { newStatus: status }
    });
    
    res.status(200).json({
      success: true,
      message: 'Statut de la commande mis à jour avec succès',
      data: order
    });
    
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    console.error('Erreur lors de la mise à jour du statut de la commande:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du statut de la commande',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Suivre une commande
 * @route   GET /api/orders/track/:orderNumber
 * @access  Public (mais vérification du propriétaire si connecté)
 */
const trackOrder = async (req, res) => {
  try {
    const { orderNumber } = req.params;
    const order = await Order.findOne({ orderNumber })
      .select('-paymentDetails -cancellationReason -notes')
      .populate('deliveryPerson', 'name phone');
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    // Vérifier que l'utilisateur est autorisé à voir cette commande
    if (req.user && order.customer.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Non autorisé à accéder à cette commande'
      });
    }
    
    // Si l'utilisateur n'est pas connecté, ne renvoyer que des informations limitées
    const response = {
      orderNumber: order.orderNumber,
      status: order.status,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      estimatedDelivery: order.estimatedDelivery,
      deliveryAddress: order.shippingAddress,
      items: order.items.map(item => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice
      })),
      tracking: order.tracking
    };
    
    // Si l'utilisateur est connecté, ajouter plus de détails
    if (req.user) {
      response.customer = order.customer;
      response.paymentMethod = order.paymentMethod;
      response.paymentStatus = order.paymentStatus;
      response.totalAmount = order.totalAmount;
      response.tax = order.tax;
      response.shippingCost = order.shippingCost;
      response.deliveryPerson = order.deliveryPerson;
    }
    
    res.status(200).json({
      success: true,
      data: response
    });
    
  } catch (error) {
    console.error('Erreur lors du suivi de la commande:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors du suivi de la commande',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * @desc    Obtenir les statistiques des commandes pour le tableau de bord client
 * @route   GET /api/orders/stats
 * @access  Privé
 */
const getOrderStats = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const stats = await Order.aggregate([
      { $match: { customer: mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalSpent: { $sum: "$totalAmount" },
          pendingOrders: {
            $sum: {
              $cond: [{ $eq: ["$status", "pending"] }, 1, 0]
            }
          },
          processingOrders: {
            $sum: {
              $cond: [{ $eq: ["$status", "processing"] }, 1, 0]
            }
          },
          shippedOrders: {
            $sum: {
              $cond: [{ $eq: ["$status", "shipped"] }, 1, 0]
            }
          },
          deliveredOrders: {
            $sum: {
              $cond: [{ $eq: ["$status", "delivered"] }, 1, 0]
            }
          },
          cancelledOrders: {
            $sum: {
              $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0]
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          totalOrders: 1,
          totalSpent: 1,
          byStatus: {
            pending: "$pendingOrders",
            processing: "$processingOrders",
            shipped: "$shippedOrders",
            delivered: "$deliveredOrders",
            cancelled: "$cancelledOrders"
          }
        }
      }
    ]);
    
    // Si l'utilisateur n'a pas encore passé de commande
    const defaultStats = {
      totalOrders: 0,
      totalSpent: 0,
      byStatus: {
        pending: 0,
        processing: 0,
        shipped: 0,
        delivered: 0,
        cancelled: 0
      }
    };
    
    res.status(200).json({
      success: true,
      data: stats[0] || defaultStats
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques des commandes:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des statistiques des commandes',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  trackOrder,
  getOrderStats,
  updateOrderStatus,
  getAllOrders
};
