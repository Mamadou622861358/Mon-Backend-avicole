const mongoose = require('mongoose');

const animalSchema = new mongoose.Schema({
  type: { type: String, required: true },
  breed: { type: String, required: true },
  age: { type: Number, required: true, min: 0 },
  weight: { type: Number, required: true, min: 0 },
  quantity: { type: Number, default: 0, min: 0 },
  farm: { type: String, required: true },
  health: { type: String, default: 'Bonne' },
  vaccinated: { type: Boolean, default: false },
  vaccination: { type: String, default: 'Non' }
}, { timestamps: true });

module.exports = mongoose.model('Animal', animalSchema);
