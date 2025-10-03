const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Schéma pour les ingrédients alimentaires
const ingredientSchema = new Schema({
  name: {
    type: String,
    required: [true, 'Le nom de l\'ingrédient est requis'],
    trim: true,
    maxlength: [100, 'Le nom ne peut pas dépasser 100 caractères']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'La description ne peut pas dépasser 500 caractères']
  },
  unit: {
    type: String,
    required: [true, 'L\'unité de mesure est requise'],
    enum: {
      values: ['kg', 'g', 'mg', 'L', 'mL', 'unité'],
      message: 'Unité de mesure non valide'
    }
  },
  stockQuantity: {
    type: Number,
    required: [true, 'La quantité en stock est requise'],
    min: [0, 'La quantité ne peut pas être négative']
  },
  minStockLevel: {
    type: Number,
    required: [true, 'Le stock minimum est requis'],
    min: [0, 'Le stock minimum ne peut pas être négatif']
  },
  supplier: {
    type: String,
    trim: true
  },
  costPerUnit: {
    type: Number,
    min: [0, 'Le coût ne peut pas être négatif']
  },
  nutritionalInfo: {
    energy: { type: Number, min: 0 }, // en kcal/100g
    protein: { type: Number, min: 0, max: 100 }, // en %
    fat: { type: Number, min: 0, max: 100 }, // en %
    fiber: { type: Number, min: 0, max: 100 }, // en %
    calcium: { type: Number, min: 0 }, // en mg/100g
    phosphorus: { type: Number, min: 0 } // en mg/100g
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Schéma pour les formules alimentaires
const feedFormulaSchema = new Schema({
  name: {
    type: String,
    required: [true, 'Le nom de la formule est requis'],
    trim: true,
    maxlength: [100, 'Le nom ne peut pas dépasser 100 caractères']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'La description ne peut pas dépasser 1000 caractères']
  },
  poultryType: {
    type: String,
    required: [true, 'Le type de volaille est requis'],
    enum: {
      values: ['poulet_de_chair', 'poule_pondeuse', 'dinde', 'caille', 'autre'],
      message: 'Type de volaille non valide'
    }
  },
  growthStage: {
    type: String,
    required: [true, 'Le stade de croissance est requis'],
    enum: {
      values: ['demarrage', 'croissance', 'finition', 'ponte', 'tous_stades'],
      message: 'Stade de croissance non valide'
    }
  },
  ingredients: [{
    ingredient: {
      type: Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: [true, 'L\'ingrédient est requis']
    },
    percentage: {
      type: Number,
      required: [true, 'Le pourcentage est requis'],
      min: [0.1, 'Le pourcentage doit être supérieur à 0'],
      max: [100, 'Le pourcentage ne peut pas dépasser 100']
    }
  }],
  nutritionalInfo: {
    energy: { type: Number, min: 0 }, // en kcal/100g
    protein: { type: Number, min: 0, max: 100 }, // en %
    fat: { type: Number, min: 0, max: 100 }, // en %
    fiber: { type: Number, min: 0, max: 100 }, // en %
    calcium: { type: Number, min: 0 }, // en mg/100g
    phosphorus: { type: Number, min: 0 } // en mg/100g
  },
  instructions: {
    type: String,
    trim: true,
    maxlength: [2000, 'Les instructions ne peuvent pas dépasser 2000 caractères']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Schéma pour le suivi de l'alimentation
const feedingScheduleSchema = new Schema({
  farm: {
    type: Schema.Types.ObjectId,
    ref: 'Farm',
    required: [true, 'La ferme est requise']
  },
  poultryBatch: {
    type: Schema.Types.ObjectId,
    ref: 'PoultryBatch',
    required: [true, 'Le lot de volailles est requis']
  },
  feedFormula: {
    type: Schema.Types.ObjectId,
    ref: 'FeedFormula',
    required: [true, 'La formule alimentaire est requise']
  },
  date: {
    type: Date,
    required: [true, 'La date est requise'],
    default: Date.now
  },
  quantity: {
    type: Number,
    required: [true, 'La quantité est requise'],
    min: [0.1, 'La quantité doit être supérieure à 0']
  },
  unit: {
    type: String,
    required: [true, 'L\'unité de mesure est requise'],
    enum: {
      values: ['kg', 'g', 'L', 'mL'],
      message: 'Unité de mesure non valide'
    }
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Les notes ne peuvent pas dépasser 500 caractères']
  },
  recordedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Schéma pour le suivi de la consommation d'eau
const waterConsumptionSchema = new Schema({
  farm: {
    type: Schema.Types.ObjectId,
    ref: 'Farm',
    required: [true, 'La ferme est requise']
  },
  poultryBatch: {
    type: Schema.Types.ObjectId,
    ref: 'PoultryBatch',
    required: [true, 'Le lot de volailles est requis']
  },
  date: {
    type: Date,
    required: [true, 'La date est requise'],
    default: Date.now
  },
  quantity: {
    type: Number,
    required: [true, 'La quantité est requise'],
    min: [0.1, 'La quantité doit être supérieure à 0']
  },
  unit: {
    type: String,
    default: 'L',
    enum: {
      values: ['L', 'mL'],
      message: 'Unité de mesure non valide'
    }
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Les notes ne peuvent pas dépasser 500 caractères']
  },
  recordedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Modèles
const Ingredient = mongoose.model('Ingredient', ingredientSchema);
const FeedFormula = mongoose.model('FeedFormula', feedFormulaSchema);
const FeedingSchedule = mongoose.model('FeedingSchedule', feedingScheduleSchema);
const WaterConsumption = mongoose.model('WaterConsumption', waterConsumptionSchema);

module.exports = {
  Ingredient,
  FeedFormula,
  FeedingSchedule,
  WaterConsumption
};
