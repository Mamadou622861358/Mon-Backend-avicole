const mongoose = require('mongoose');

// Sous-schéma pour les options personnalisables
const productOptionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Le nom de l\'option est requis'],
    trim: true,
    maxlength: [50, 'Le nom de l\'option ne peut pas dépasser 50 caractères']
  },
  values: [{
    type: String,
    required: [true, 'Les valeurs de l\'option sont requises'],
    trim: true
  }],
  required: {
    type: Boolean,
    default: false
  }
}, { _id: false });

// Sous-schéma pour les variantes de produits
const variantSchema = new mongoose.Schema({
  sku: {
    type: String,
    required: [true, 'La référence SKU est requise'],
    unique: true,
    trim: true,
    uppercase: true,
    match: [/^[A-Z0-9-]+$/, 'Format SKU invalide. Utilisez des lettres majuscules, des chiffres et des tirets']
  },
  name: {
    type: String,
    required: [true, 'Le nom de la variante est requis'],
    trim: true,
    maxlength: [100, 'Le nom ne peut pas dépasser 100 caractères']
  },
  options: {
    type: Map,
    of: String,
    required: [true, 'Les options de la variante sont requises']
  },
  price: {
    type: Number,
    required: [true, 'Le prix est requis'],
    min: [0, 'Le prix ne peut pas être négatif']
  },
  compareAtPrice: {
    type: Number,
    min: [0, 'Le prix de comparaison ne peut pas être négatif'],
    validate: {
      validator: function(v) {
        return v === null || v > this.price;
      },
      message: 'Le prix de comparaison doit être supérieur au prix de vente'
    },
    default: null
  },
  costPerItem: {
    type: Number,
    min: [0, 'Le coût ne peut pas être négatif'],
    default: 0
  },
  quantity: {
    type: Number,
    required: [true, 'La quantité est requise'],
    min: [0, 'La quantité ne peut pas être négative'],
    validate: {
      validator: Number.isInteger,
      message: 'La quantité doit être un nombre entier'
    },
    default: 0
  },
  weight: {
    value: {
      type: Number,
      min: [0, 'Le poids ne peut pas être négatif'],
      default: 0
    },
    unit: {
      type: String,
      enum: {
        values: ['g', 'kg', 'lb', 'oz'],
        message: 'Unité de poids non valide'
      },
      default: 'kg'
    }
  },
  barcode: {
    type: String,
    trim: true,
    uppercase: true
  },
  images: [{
    type: String,
    validate: {
      validator: function(v) {
        return /\.(jpg|jpeg|png|webp)$/i.test(v);
      },
      message: 'Format d\'image invalide. Utilisez JPG, JPEG, PNG ou WebP'
    }
  }],
  status: {
    type: String,
    enum: {
      values: ['active', 'draft', 'archived'],
      message: 'Statut de variante non valide'
    },
    default: 'active'
  },
  trackInventory: {
    type: Boolean,
    default: true
  },
  inventoryPolicy: {
    type: String,
    enum: {
      values: ['deny', 'continue'],
      message: 'Politique d\'inventaire non valide'
    },
    default: 'deny'
  },
  lowStockThreshold: {
    type: Number,
    min: [0, 'Le seuil de stock bas ne peut pas être négatif'],
    default: 0
  },
  taxExempt: {
    type: Boolean,
    default: false
  },
  requiresShipping: {
    type: Boolean,
    default: true
  }
}, { _id: false });

// Schéma principal du produit
const productSchema = new mongoose.Schema({
  // Informations de base
  name: {
    type: String,
    required: [true, 'Le nom du produit est requis'],
    trim: true,
    minlength: [2, 'Le nom doit contenir au moins 2 caractères'],
    maxlength: [100, 'Le nom ne peut pas dépasser 100 caractères']
  },
  description: {
    type: String,
    required: [true, 'La description est requise'],
    minlength: [10, 'La description doit contenir au moins 10 caractères'],
    maxlength: [10000, 'La description ne peut pas dépasser 10000 caractères']
  },
  seo: {
    title: {
      type: String,
      trim: true,
      maxlength: [70, 'Le titre SEO ne peut pas dépasser 70 caractères']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [320, 'La description SEO ne peut pas dépasser 320 caractères']
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9-]+$/, 'Le slug ne peut contenir que des lettres minuscules, des chiffres et des tirets']
    }
  },
  // Organisation
  type: {
    type: String,
    enum: {
      values: ['physical', 'digital', 'service'],
      message: 'Type de produit non valide'
    },
    default: 'physical'
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'La catégorie est requise']
  },
  subcategories: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category'
  }],
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Un tag ne peut pas dépasser 30 caractères']
  }],
  collections: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Collection'
  }],
  // Prix et inventaire
  basePrice: {
    type: Number,
    min: [0, 'Le prix de base ne peut pas être négatif'],
    default: 0
  },
  compareAtPrice: {
    type: Number,
    min: [0, 'Le prix de comparaison ne peut pas être négatif'],
    default: 0
  },
  costPerItem: {
    type: Number,
    min: [0, 'Le coût ne peut pas être négatif'],
    default: 0
  },
  taxCategory: {
    type: String,
    enum: {
      values: ['standard', 'reduced', 'zero', 'exempt'],
      message: 'Catégorie de taxe non valide'
    },
    default: 'standard'
  },
  // Options et variantes
  hasVariants: {
    type: Boolean,
    default: false
  },
  options: [productOptionSchema],
  variants: [variantSchema],
  // Images
  images: [{
    url: {
      type: String,
      required: true,
      validate: {
        validator: function(v) {
          return /\.(jpg|jpeg|png|webp|gif)$/i.test(v);
        },
        message: 'Format d\'image invalide. Utilisez JPG, JPEG, PNG, GIF ou WebP'
      }
    },
    altText: {
      type: String,
      maxlength: [125, 'Le texte alternatif ne peut pas dépasser 125 caractères']
    },
    position: {
      type: Number,
      min: 0,
      default: 0
    },
    isDefault: {
      type: Boolean,
      default: false
    }
  }],
  // Livraison
  weight: {
    value: {
      type: Number,
      min: [0, 'Le poids ne peut pas être négatif'],
      default: 0
    },
    unit: {
      type: String,
      enum: {
        values: ['g', 'kg', 'lb', 'oz'],
        message: 'Unité de poids non valide'
      },
      default: 'kg'
    }
  },
  dimensions: {
    length: {
      value: { type: Number, min: 0, default: 0 },
      unit: { type: String, enum: ['mm', 'cm', 'm', 'in', 'ft'], default: 'cm' }
    },
    width: {
      value: { type: Number, min: 0, default: 0 },
      unit: { type: String, enum: ['mm', 'cm', 'm', 'in', 'ft'], default: 'cm' }
    },
    height: {
      value: { type: Number, min: 0, default: 0 },
      unit: { type: String, enum: ['mm', 'cm', 'm', 'in', 'ft'], default: 'cm' }
    }
  },
  // Références
  farm: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Farm',
    required: [true, 'La ferme est requise']
  },
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Le créateur du produit est requis']
  },
  lastModifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  // Métadonnées
  metadata: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  // Statut et visibilité
  status: {
    type: String,
    enum: {
      values: ['draft', 'active', 'archived', 'out_of_stock'],
      message: 'Statut de produit non valide'
    },
    default: 'draft'
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  isBestSeller: {
    type: Boolean,
    default: false
  },
  isNew: {
    type: Boolean,
    default: true
  },
  isDigital: {
    type: Boolean,
    default: false
  },
  requiresShipping: {
    type: Boolean,
    default: true
  },
  isGiftCard: {
    type: Boolean,
    default: false
  },
  // Dates importantes
  availableStartDate: {
    type: Date,
    default: Date.now
  },
  availableEndDate: {
    type: Date
  },
  // Statistiques
  viewCount: {
    type: Number,
    default: 0,
    min: 0
  },
  purchaseCount: {
    type: Number,
    default: 0,
    min: 0
  },
  averageRating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  reviewCount: {
    type: Number,
    default: 0,
    min: 0
  }

}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
  strict: 'throw' // S'assure que les champs non définis dans le schéma génèrent une erreur
});

// Index pour les recherches et les performances
productSchema.index({ name: 'text', description: 'text', 'seo.title': 'text', 'seo.description': 'text', tags: 'text' });
productSchema.index({ farm: 1, status: 1 }); // Pour les requêtes de listage par ferme et statut
productSchema.index({ category: 1, status: 1 }); // Pour le filtrage par catégorie
productSchema.index({ 'collections': 1 }); // Pour les collections de produits
productSchema.index({ createdAt: -1 }); // Pour le tri par date de création
productSchema.index({ 'variants.sku': 1 }, { unique: true, sparse: true }); // Pour la recherche par SKU

// Middleware pour mettre à jour les champs calculés avant la sauvegarde
productSchema.pre('save', function(next) {
  const product = this;
  
  // Mettre à jour le slug SEO s'il n'est pas défini
  if (!product.seo.slug && product.name) {
    product.seo.slug = product.name
      .toLowerCase()
      .replace(/[^\w\s-]/g, '') // Supprimer les caractères spéciaux
      .replace(/\s+/g, '-') // Remplacer les espaces par des tirets
      .replace(/--+/g, '-') // Remplacer les tirets multiples par un seul
      .replace(/^-+|-+$/g, ''); // Supprimer les tirets en début et fin
  }
  
  // Mettre à jour le statut en fonction du stock
  if (product.isModified('variants') || product.isModified('hasVariants')) {
    if (product.hasVariants) {
      const totalQuantity = product.variants.reduce((sum, variant) => sum + (variant.quantity || 0), 0);
      if (totalQuantity === 0) {
        product.status = 'out_of_stock';
      } else if (product.status === 'out_of_stock') {
        product.status = 'active';
      }
    } else if (product.quantity === 0) {
      product.status = 'out_of_stock';
    } else if (product.status === 'out_of_stock') {
      product.status = 'active';
    }
  }
  
  // Mettre à jour la date de fin de disponibilité si nécessaire
  if (product.availableEndDate && product.availableEndDate < new Date()) {
    product.status = 'archived';
  }
  
  next();
});

// Middleware pour mettre à jour les références avant la sauvegarde
productSchema.pre('save', async function(next) {
  // Vérifier que la catégorie existe
  if (this.isModified('category')) {
    const Category = mongoose.model('Category');
    const category = await Category.findById(this.category);
    if (!category) {
      throw new Error('La catégorie spécifiée n\'existe pas');
    }
    
    // Vérifier que les sous-catégories appartiennent à la catégorie principale
    if (this.subcategories && this.subcategories.length > 0) {
      const subcategories = await Category.find({ 
        _id: { $in: this.subcategories },
        parent: this.category
      });
      
      if (subcategories.length !== this.subcategories.length) {
        throw new Error('Une ou plusieurs sous-catégories ne sont pas valides pour cette catégorie');
      }
    }
  }
  
  // Vérifier que la ferme existe
  if (this.isModified('farm')) {
    const Farm = mongoose.model('Farm');
    const farm = await Farm.findById(this.farm);
    if (!farm) {
      throw new Error('La ferme spécifiée n\'existe pas');
    }
  }
  
  // Mettre à jour lastModifiedBy si l'utilisateur est connecté
  if (this.isModified() && this._update && this._update.$set) {
    this.lastModifiedBy = this._update.$set.lastModifiedBy;
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);
