/**
 * Modèle Order - Gestion des commandes
 */

const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      unique: true,
      // Ne pas rendre requis car il est généré automatiquement
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Le client est requis"],
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        quantity: {
          type: Number,
          required: true,
          min: [1, "La quantité doit être au moins 1"],
        },
        unitPrice: {
          type: Number,
          required: true,
          min: [0, "Le prix unitaire ne peut pas être négatif"],
        },
        totalPrice: {
          type: Number,
          required: true,
          min: [0, "Le prix total ne peut pas être négatif"],
        },
      },
    ],
    subtotal: {
      type: Number,
      required: true,
      min: [0, "Le sous-total ne peut pas être négatif"],
    },
    tax: {
      type: Number,
      default: 0,
      min: [0, "La taxe ne peut pas être négative"],
    },
    shippingCost: {
      type: Number,
      default: 0,
      min: [0, "Les frais de livraison ne peuvent pas être négatifs"],
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, "Le montant total ne peut pas être négatif"],
    },
    currency: {
      type: String,
      default: "GNF",
      enum: ["GNF", "USD", "EUR"],
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: [
          "pending",
          "confirmed",
          "processing",
          "shipped",
          "delivered",
          "cancelled",
        ],
        message:
          "Le statut doit être : pending, confirmed, processing, shipped, delivered, ou cancelled",
      },
      default: "pending",
    },
    paymentMethod: {
      type: String,
      required: [true, "La méthode de paiement est requise"],
      enum: {
        values: ["cod", "om", "mobile_money", "bank_transfer"],
        message:
          "La méthode de paiement doit être : cod, om, mobile_money, ou bank_transfer",
      },
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: {
        values: ["pending", "paid", "failed", "refunded"],
        message:
          "Le statut de paiement doit être : pending, paid, failed, ou refunded",
      },
      default: "pending",
    },
    shippingAddress: {
      firstName: {
        type: String,
        required: true,
        trim: true,
      },
      lastName: {
        type: String,
        required: true,
        trim: true,
      },
      address: {
        type: String,
        required: true,
        trim: true,
      },
      city: {
        type: String,
        required: true,
        trim: true,
      },
      district: {
        type: String,
        required: true,
        trim: true,
      },
      phone: {
        type: String,
        required: true,
        trim: true,
      },
    },
    deliveryInstructions: String,
    estimatedDelivery: Date,
    actualDelivery: Date,
    notes: String,
    cancelledAt: Date,
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    cancellationReason: String,
  },
  {
    timestamps: true,
  }
);

// Index pour la recherche et les performances
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ customer: 1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ "shippingAddress.city": 1 });

// Virtual pour le nom complet du client de livraison
orderSchema.virtual("shippingFullName").get(function () {
  return `${this.shippingAddress.firstName} ${this.shippingAddress.lastName}`;
});

// Virtual pour le statut de livraison
orderSchema.virtual("deliveryStatus").get(function () {
  if (this.status === "delivered") return "livré";
  if (this.status === "shipped") return "en cours de livraison";
  if (this.status === "processing") return "en préparation";
  if (this.status === "confirmed") return "confirmé";
  if (this.status === "pending") return "en attente";
  if (this.status === "cancelled") return "annulé";
  return "inconnu";
});

// Middleware pour générer le numéro de commande
orderSchema.pre("save", function (next) {
  if (this.isNew && !this.orderNumber) {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const random = Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, "0");
    this.orderNumber = `CMD-${year}${month}${day}-${random}`;
  }
  next();
});

// Méthode pour calculer le total
orderSchema.methods.calculateTotal = function () {
  this.subtotal = this.items.reduce((sum, item) => sum + item.totalPrice, 0);
  this.totalAmount = this.subtotal + this.tax + this.shippingCost;
  return this.save();
};

// Méthode pour mettre à jour le statut
orderSchema.methods.updateStatus = function (newStatus, userId = null) {
  this.status = newStatus;

  if (newStatus === "delivered") {
    this.actualDelivery = new Date();
  } else if (newStatus === "cancelled") {
    this.cancelledAt = new Date();
    this.cancelledBy = userId;
  }

  return this.save();
};

// Méthode pour annuler la commande
orderSchema.methods.cancel = function (userId, reason) {
  this.status = "cancelled";
  this.cancelledAt = new Date();
  this.cancelledBy = userId;
  this.cancellationReason = reason;

  return this.save();
};

// Méthode statique pour obtenir les commandes d'un client
orderSchema.statics.getCustomerOrders = function (customerId, filters = {}) {
  const query = { customer: customerId };

  if (filters.status) query.status = filters.status;
  if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus;

  return this.find(query)
    .populate("items.product", "name images category")
    .sort({ createdAt: -1 });
};

// Méthode statique pour obtenir les statistiques des commandes
orderSchema.statics.getOrderStats = function (filters = {}) {
  const matchStage = {};

  if (filters.startDate)
    matchStage.createdAt = { $gte: new Date(filters.startDate) };
  if (filters.endDate) {
    matchStage.createdAt = {
      ...matchStage.createdAt,
      $lte: new Date(filters.endDate),
    };
  }
  if (filters.status) matchStage.status = filters.status;

  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: "$totalAmount" },
        averageOrderValue: { $avg: "$totalAmount" },
        ordersByStatus: { $push: "$status" },
      },
    },
  ]);
};

module.exports = mongoose.model("Order", orderSchema);
