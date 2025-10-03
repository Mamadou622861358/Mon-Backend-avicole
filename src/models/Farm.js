const mongoose = require("mongoose");
const validator = require("validator");

const poultryBatchSchema = new mongoose.Schema(
  {
    batchNumber: {
      type: String,
      required: [true, "Le numéro de lot est requis"],
      trim: true,
    },
    poultryType: {
      type: String,
      required: [true, "Le type de volaille est requis"],
      enum: [
        "poulet",
        "poule",
        "poulette",
        "coq",
        "poussin",
        "canard",
        "dinde",
        "autre",
      ],
      default: "poulet",
    },
    breed: {
      type: String,
      required: [true, "La race est requise"],
      trim: true,
    },
    quantity: {
      type: Number,
      required: [true, "La quantité est requise"],
      min: [1, "La quantité doit être supérieure à 0"],
    },
    entryDate: {
      type: Date,
      required: [true, "La date d'entrée est requise"],
      default: Date.now,
    },
    ageInWeeks: {
      type: Number,
      required: [true, "L'âge en semaines est requis"],
      min: [0, "L'âge ne peut pas être négatif"],
    },
    source: {
      type: String,
      required: [true, "La source est requise"],
      enum: ["écloserie", "éleveur", "autre ferme", "autre"],
      default: "écloserie",
    },
    status: {
      type: String,
      enum: ["en_croissance", "en_ponte", "réforme", "abattu", "décédé"],
      default: "en_croissance",
    },
    notes: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const farmSchema = new mongoose.Schema(
  {
    // Informations de base
    name: {
      type: String,
      required: [true, "Le nom de la ferme est requis"],
      trim: true,
      maxlength: [100, "Le nom ne peut pas dépasser 100 caractères"],
    },
    description: {
      type: String,
      required: [true, "La description est requise"],
      trim: true,
      maxlength: [1000, "La description ne peut pas dépasser 1000 caractères"],
    },

    // Contact
    contactPerson: {
      fullName: {
        type: String,
        required: [true, "Le nom du contact est requis"],
        trim: true,
      },
      phone: {
        type: String,
        required: [true, "Le numéro de téléphone est requis"],
        validate: {
          validator: function (v) {
            return /^[0-9\-\+\(\)\s]{8,20}$/.test(v);
          },
          message: (props) =>
            `${props.value} n'est pas un numéro de téléphone valide!`,
        },
      },
      email: {
        type: String,
        required: [true, "L'email est requis"],
        lowercase: true,
        trim: true,
        validate: [validator.isEmail, "Veuillez fournir un email valide"],
      },
      role: {
        type: String,
        required: [true, "Le rôle du contact est requis"],
        trim: true,
      },
    },

    // Adresse
    address: {
      street: {
        type: String,
        required: [true, "La rue est requise"],
        trim: true,
      },
      city: {
        type: String,
        required: [true, "La ville est requise"],
        trim: true,
      },
      region: {
        type: String,
        required: [true, "La région est requise"],
        trim: true,
      },
      country: {
        type: String,
        required: [true, "Le pays est requis"],
        default: "Guinée",
      },
      postalCode: {
        type: String,
        trim: true,
      },
      coordinates: {
        // Format: [longitude, latitude]
        type: [Number],
        index: "2dsphere",
      },
    },

    // Informations sur l'exploitation
    farmType: {
      type: [
        {
          type: String,
          enum: [
            "poulet_de_chair",
            "poules_pondeuses",
            "reproduction",
            "couvoir",
            "autre",
          ],
        },
      ],
      required: [true, "Le type d'exploitation est requis"],
    },

    // Capacité et infrastructure
    capacity: {
      totalBirds: {
        type: Number,
        min: [0, "La capacité ne peut pas être négative"],
      },
      numberOfSheds: {
        type: Number,
        min: [0, "Le nombre de bâtiments ne peut pas être négatif"],
      },
      area: {
        value: Number,
        unit: {
          type: String,
          enum: ["m²", "ha"],
          default: "m²",
        },
      },
    },

    // Cheptel
    poultryBatches: [poultryBatchSchema],

    // Statuts et certifications
    certifications: [
      {
        name: {
          type: String,
          required: true,
          trim: true,
        },
        issuingAuthority: {
          type: String,
          required: true,
          trim: true,
        },
        dateIssued: {
          type: Date,
          default: Date.now,
        },
        expiryDate: Date,
        isActive: {
          type: Boolean,
          default: true,
        },
      },
    ],

    // Images et médias
    images: [
      {
        url: {
          type: String,
          required: [true, "L'URL de l'image est requise"],
        },
        caption: {
          type: String,
          trim: true,
          maxlength: [200, "La légende ne peut pas dépasser 200 caractères"],
        },
        isPrimary: {
          type: Boolean,
          default: false,
        },
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // Propriétaire et gestion
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Le propriétaire est requis"],
    },
    managers: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        role: {
          type: String,
          required: true,
          enum: ["gestionnaire", "vétérinaire", "responsable_élevage", "autre"],
        },
        permissions: [String],
        addedAt: {
          type: Date,
          default: Date.now,
        },
        addedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      },
    ],

    // Statut et visibilité
    status: {
      type: String,
      enum: ["actif", "inactif", "en_construction", "en_pause"],
      default: "actif",
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },

    // Statistiques
    stats: {
      totalBirds: {
        type: Number,
        default: 0,
      },
      activeBatches: {
        type: Number,
        default: 0,
      },
      monthlyProduction: {
        eggs: {
          type: Number,
          default: 0,
        },
        meat: {
          type: Number,
          default: 0,
        },
        date: {
          type: Date,
          default: Date.now,
        },
      },
      averageMortalityRate: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
    },

    // Métadonnées
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index pour les recherches textuelles
farmSchema.index({
  name: "text",
  description: "text",
  "contactPerson.fullName": "text",
  "address.city": "text",
  "address.region": "text",
});

// Index pour les recherches géospatiales
farmSchema.index({ "address.coordinates": "2dsphere" });

// Middleware pour mettre à jour les statistiques avant la sauvegarde
farmSchema.pre("save", async function (next) {
  // Mettre à jour le nombre total d'oiseaux
  if (this.poultryBatches && this.poultryBatches.length > 0) {
    this.stats.totalBirds = this.poultryBatches
      .filter((batch) => batch.isActive)
      .reduce((sum, batch) => sum + (batch.quantity || 0), 0);

    this.stats.activeBatches = this.poultryBatches.filter(
      (batch) => batch.isActive
    ).length;
  }

  // Mettre à jour la date de modification
  this.updatedAt = Date.now();

  next();
});

// Méthode pour ajouter un lot de volailles
farmSchema.methods.addPoultryBatch = async function (batchData) {
  this.poultryBatches.push(batchData);
  return this.save();
};

// Méthode pour mettre à jour un lot de volailles
farmSchema.methods.updatePoultryBatch = async function (batchId, updateData) {
  const batch = this.poultryBatches.id(batchId);
  if (!batch) {
    throw new Error("Lot non trouvé");
  }

  Object.assign(batch, updateData);
  batch.updatedAt = Date.now();

  return this.save();
};

// Méthode pour supprimer un lot de volailles (soft delete)
farmSchema.methods.removePoultryBatch = async function (batchId) {
  const batch = this.poultryBatches.id(batchId);
  if (!batch) {
    throw new Error("Lot non trouvé");
  }

  batch.isActive = false;
  return this.save();
};

// Méthode pour calculer le taux de mortalité
farmSchema.methods.calculateMortalityRate = function () {
  if (this.poultryBatches.length === 0) return 0;

  const activeBatches = this.poultryBatches.filter((batch) => batch.isActive);
  if (activeBatches.length === 0) return 0;

  const totalBirds = activeBatches.reduce(
    (sum, batch) => sum + batch.initialQuantity,
    0
  );
  const deadBirds = activeBatches.reduce(
    (sum, batch) => sum + (batch.deaths || 0),
    0
  );

  return totalBirds > 0 ? (deadBirds / totalBirds) * 100 : 0;
};

const Farm = mongoose.model("Farm", farmSchema);

module.exports = Farm;
