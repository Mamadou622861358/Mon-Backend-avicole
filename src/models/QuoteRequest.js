const mongoose = require('mongoose');

const QuoteItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  quantity: { type: Number, default: 1, min: 1 },
  notes: { type: String, default: '' }
}, { _id: false });

const QuoteRequestSchema = new mongoose.Schema({
  // Identité
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true },
  phone: { type: String, default: '' },
  company: { type: String, default: '' },

  // Besoin
  category: { type: String, required: true, enum: ['pondeuses','chair','reproducteurs','abattoir','couvoir','aliments','autre'], default: 'autre' },
  items: { type: [QuoteItemSchema], default: [] },
  budget: { type: Number, default: null },
  message: { type: String, default: '' },

  // État
  status: { type: String, enum: ['new','in_review','quoted','rejected','closed'], default: 'new', index: true },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

  // Méta
  source: { type: String, default: 'web' },
  metadata: { type: Map, of: String, default: {} }
}, {
  timestamps: true
});

// Notes internes (admin)
QuoteRequestSchema.add({
  notes: {
    type: [
      new mongoose.Schema({
        text: { type: String, required: true },
        author: { type: String, default: 'admin' },
        createdAt: { type: Date, default: Date.now }
      }, { _id: false })
    ],
    default: []
  }
});

const QuoteRequest = mongoose.model('QuoteRequest', QuoteRequestSchema);
module.exports = QuoteRequest;
