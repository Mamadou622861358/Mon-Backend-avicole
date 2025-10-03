const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Le nom de la catégorie est requis'],
    trim: true,
    unique: true,
    maxlength: [50, 'Le nom de la catégorie ne peut pas dépasser 50 caractères']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'La description ne peut pas dépasser 500 caractères']
  },
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true,
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  order: {
    type: Number,
    default: 0
  },
  // Types de catégories
  isProductCategory: { type: Boolean, default: false },
  isForumCategory: { type: Boolean, default: false },
  isFarmCategory: { type: Boolean, default: false },
  isBlogCategory: { type: Boolean, default: false },
  isEventCategory: { type: Boolean, default: false }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index pour les recherches par nom et slug
categorySchema.index({ name: 'text', slug: 'text' });

// Méthode pour formater le slug à partir du nom
categorySchema.methods.generateSlug = function() {
  this.slug = this.name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '') // Supprime les caractères spéciaux
    .replace(/\s+/g, '-') // Remplace les espaces par des tirets
    .replace(/--+/g, '-') // Remplace les tirets multiples par un seul
    .trim();
};

// Middleware pour générer le slug avant la sauvegarde
categorySchema.pre('save', function(next) {
  if (this.isModified('name') && !this.slug) {
    this.generateSlug();
  }
  next();
});

// Méthode pour obtenir le chemin complet de la catégorie (y compris les parents)
categorySchema.virtual('path').get(function() {
  let path = [];
  let current = this;
  
  while (current) {
    path.unshift(current.name);
    current = current.parent;
  }
  
  return path.join(' > ');
});

// Méthode statique pour trouver toutes les catégories avec pagination
categorySchema.statics.findWithPagination = async function(query = {}, options = {}) {
  const { page = 1, limit = 10, sort = { order: 1 } } = options;
  
  const count = await this.countDocuments(query);
  const categories = await this.find(query)
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('parent', 'name');
  
  return {
    data: categories,
    pagination: {
      total: count,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(count / limit)
    }
  };
};

// Méthode statique pour obtenir une arborescence de catégories
categorySchema.statics.getCategoryTree = async function() {
  const categories = await this.find({ isActive: true });
  
  const buildTree = (parentId = null) => {
    return categories
      .filter(cat => (cat.parent ? cat.parent.equals(parentId) : !parentId))
      .map(cat => ({
        ...cat.toObject(),
        children: buildTree(cat._id)
      }));
  };
  
  return buildTree();
};

// Méthode pour vérifier si la catégorie est utilisée
categorySchema.methods.isInUse = async function() {
  // Vérifier si des produits utilisent cette catégorie
  const Product = mongoose.model('Product');
  const productCount = await Product.countDocuments({ category: this._id });
  
  // Vérifier si des sous-catégories existent
  const childCount = await this.model('Category').countDocuments({ parent: this._id });
  
  return productCount > 0 || childCount > 0;
};

// Création du modèle
const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
