const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000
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
    trim: true,
    lowercase: true,
    unique: true
  },
  image: {
    type: String,
    trim: true
  },
  order: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

// Méthodes statiques
categorySchema.statics.findActive = function() {
  return this.find({ isActive: true });
};

// Middleware pour gérer les références circulaires
categorySchema.pre('remove', async function(next) {
  // Mettre à jour les sous-catégories pour les rattacher au parent
  await this.model('Category').updateMany(
    { parent: this._id },
    { $set: { parent: this.parent } }
  );
  next();
});

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
