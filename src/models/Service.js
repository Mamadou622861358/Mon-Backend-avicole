const mongoose = require("mongoose");

// Schéma pour les devis
const quoteSchema = new mongoose.Schema(
  {
    // Client demandeur
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Type de service demandé
    serviceType: {
      type: String,
      enum: [
        "equipement_pondeuses",
        "equipement_chair",
        "equipement_reproducteurs",
        "abattoir",
        "couvoir",
        "fabrication_aliments",
        "consultation",
        "formation",
        "autre",
      ],
      required: true,
    },

    // Détails de la demande
    projectDetails: {
      title: {
        type: String,
        required: true,
        trim: true,
        maxlength: [200, "Le titre ne peut pas dépasser 200 caractères"],
      },
      description: {
        type: String,
        required: true,
        trim: true,
        maxlength: [
          2000,
          "La description ne peut pas dépasser 2000 caractères",
        ],
      },
      capacity: {
        type: Number,
        min: [1, "La capacité doit être supérieure à 0"],
      },
      budget: {
        min: Number,
        max: Number,
        currency: {
          type: String,
          default: "GNF",
        },
      },
      timeline: {
        startDate: Date,
        endDate: Date,
        isFlexible: {
          type: Boolean,
          default: true,
        },
      },
      location: {
        address: String,
        city: String,
        region: String,
        coordinates: {
          type: [Number], // [longitude, latitude]
          index: "2dsphere",
        },
      },
    },

    // Spécifications techniques
    specifications: {
      equipmentNeeded: [String],
      technicalRequirements: String,
      specialNeeds: String,
      existingInfrastructure: String,
    },

    // Fichiers joints
    attachments: [
      {
        filename: String,
        originalName: String,
        mimeType: String,
        size: Number,
        url: String,
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // Statut du devis
    status: {
      type: String,
      enum: [
        "pending",
        "in_review",
        "quoted",
        "accepted",
        "rejected",
        "expired",
      ],
      default: "pending",
      index: true,
    },

    // Réponse du fournisseur
    quote: {
      provider: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      totalAmount: Number,
      currency: {
        type: String,
        default: "GNF",
      },
      breakdown: [
        {
          item: String,
          quantity: Number,
          unitPrice: Number,
          totalPrice: Number,
          description: String,
        },
      ],
      validUntil: Date,
      terms: String,
      deliveryTime: String,
      warranty: String,
      quotedAt: Date,
      quotedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    },

    // Suivi des communications
    communications: [
      {
        from: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        to: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        message: {
          type: String,
          required: true,
          trim: true,
        },
        attachments: [String],
        sentAt: {
          type: Date,
          default: Date.now,
        },
        isRead: {
          type: Boolean,
          default: false,
        },
      },
    ],

    // Métadonnées
    priority: {
      type: String,
      enum: ["low", "normal", "high", "urgent"],
      default: "normal",
    },

    source: {
      type: String,
      enum: ["website", "phone", "email", "referral", "other"],
      default: "website",
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Schéma pour les projets industriels
const industrialProjectSchema = new mongoose.Schema(
  {
    // Informations de base
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: [200, "Le nom ne peut pas dépasser 200 caractères"],
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: [3000, "La description ne peut pas dépasser 3000 caractères"],
    },

    // Catégorie du projet
    category: {
      type: String,
      enum: [
        "ferme_complete",
        "equipement_pondeuses",
        "equipement_chair",
        "equipement_reproducteurs",
        "abattoir_moderne",
        "couvoir_industriel",
        "usine_aliments",
        "laboratoire",
        "autre",
      ],
      required: true,
    },

    // Spécifications techniques
    specifications: {
      capacity: {
        value: Number,
        unit: String,
        description: String,
      },
      equipment: [
        {
          name: String,
          brand: String,
          model: String,
          quantity: Number,
          specifications: String,
          price: Number,
        },
      ],
      infrastructure: {
        buildings: [
          {
            type: String,
            area: Number,
            specifications: String,
          },
        ],
        utilities: [String],
        specialFeatures: [String],
      },
      technology: {
        automationLevel: {
          type: String,
          enum: ["manual", "semi_automated", "fully_automated"],
        },
        monitoringSystems: [String],
        controlSystems: [String],
      },
    },

    // Informations financières
    pricing: {
      basePrice: {
        type: Number,
        required: true,
      },
      currency: {
        type: String,
        default: "GNF",
      },
      priceBreakdown: [
        {
          category: String,
          amount: Number,
          percentage: Number,
          description: String,
        },
      ],
      financingOptions: [
        {
          type: String,
          terms: String,
          interestRate: Number,
          description: String,
        },
      ],
    },

    // Timeline du projet
    timeline: {
      designPhase: {
        duration: Number, // en jours
        description: String,
      },
      procurementPhase: {
        duration: Number,
        description: String,
      },
      constructionPhase: {
        duration: Number,
        description: String,
      },
      commissioningPhase: {
        duration: Number,
        description: String,
      },
      totalDuration: Number,
      milestones: [
        {
          name: String,
          description: String,
          expectedDate: Date,
          dependencies: [String],
        },
      ],
    },

    // Médias et documentation
    media: {
      images: [
        {
          url: String,
          caption: String,
          isPrimary: Boolean,
          category: {
            type: String,
            enum: ["exterior", "interior", "equipment", "diagram", "other"],
          },
        },
      ],
      videos: [
        {
          url: String,
          title: String,
          description: String,
          duration: Number,
        },
      ],
      documents: [
        {
          name: String,
          type: String,
          url: String,
          description: String,
          isPublic: Boolean,
        },
      ],
      brochures: [
        {
          title: String,
          url: String,
          language: String,
        },
      ],
    },

    // Cas d'usage et références
    caseStudies: [
      {
        clientName: String,
        location: String,
        projectSize: String,
        completionDate: Date,
        results: String,
        testimonial: String,
        images: [String],
      },
    ],

    // Statut et disponibilité
    status: {
      type: String,
      enum: ["available", "limited", "custom_only", "discontinued"],
      default: "available",
    },

    availability: {
      regions: [String],
      leadTime: {
        min: Number,
        max: Number,
        unit: {
          type: String,
          enum: ["days", "weeks", "months"],
        },
      },
    },

    // Métadonnées
    featured: {
      type: Boolean,
      default: false,
    },

    tags: [String],

    seoData: {
      metaTitle: String,
      metaDescription: String,
      keywords: [String],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index pour les recherches
quoteSchema.index({ client: 1, status: 1 });
quoteSchema.index({ serviceType: 1, status: 1 });
quoteSchema.index({ createdAt: -1 });
quoteSchema.index({ "projectDetails.location.coordinates": "2dsphere" });

industrialProjectSchema.index({ category: 1, status: 1 });
industrialProjectSchema.index({ featured: 1, status: 1 });
industrialProjectSchema.index({
  name: "text",
  description: "text",
  "specifications.equipment.name": "text",
});

// Méthodes pour les devis
quoteSchema.methods.addCommunication = function (
  fromUserId,
  toUserId,
  message,
  attachments = []
) {
  this.communications.push({
    from: fromUserId,
    to: toUserId,
    message,
    attachments,
    sentAt: new Date(),
  });

  return this.save();
};

quoteSchema.methods.updateStatus = function (newStatus, userId) {
  this.status = newStatus;

  // Ajouter une communication système pour le changement de statut
  const statusMessages = {
    in_review: "Votre demande de devis est en cours d'examen.",
    quoted: "Un devis a été préparé pour votre projet.",
    accepted: "Le devis a été accepté. Le projet peut commencer.",
    rejected: "Le devis a été rejeté.",
    expired: "Le devis a expiré.",
  };

  if (statusMessages[newStatus]) {
    this.communications.push({
      from: userId,
      to: this.client,
      message: statusMessages[newStatus],
      sentAt: new Date(),
    });
  }

  return this.save();
};

quoteSchema.methods.generateQuote = function (providerData, userId) {
  this.quote = {
    ...providerData,
    quotedAt: new Date(),
    quotedBy: userId,
  };

  this.status = "quoted";

  return this.save();
};

// Méthodes pour les projets industriels
industrialProjectSchema.methods.calculateROI = function (clientData) {
  // Calcul simplifié du ROI basé sur la capacité et les prix du marché
  const { capacity, productionType } = clientData;

  // Prix moyens du marché (à ajuster selon les données réelles)
  const marketPrices = {
    eggs: 150, // GNF par œuf
    meat: 25000, // GNF par kg
    chicks: 3000, // GNF par poussin
  };

  // Calculs basiques (à améliorer avec des données plus précises)
  let annualRevenue = 0;
  let operatingCosts = 0;

  if (productionType === "pondeuses") {
    annualRevenue = capacity * 280 * marketPrices.eggs; // 280 œufs/poule/an
    operatingCosts = this.pricing.basePrice * 0.15; // 15% du coût d'investissement
  } else if (productionType === "chair") {
    annualRevenue = capacity * 6 * 2.5 * marketPrices.meat; // 6 cycles/an, 2.5kg/poulet
    operatingCosts = this.pricing.basePrice * 0.2; // 20% du coût d'investissement
  }

  const netAnnualProfit = annualRevenue - operatingCosts;
  const paybackPeriod = this.pricing.basePrice / netAnnualProfit;
  const roi = (netAnnualProfit / this.pricing.basePrice) * 100;

  return {
    annualRevenue,
    operatingCosts,
    netAnnualProfit,
    paybackPeriod: Math.round(paybackPeriod * 10) / 10,
    roi: Math.round(roi * 10) / 10,
  };
};

const Quote = mongoose.model("Quote", quoteSchema);
const IndustrialProject = mongoose.model(
  "IndustrialProject",
  industrialProjectSchema
);

module.exports = {
  Quote,
  IndustrialProject,
};
