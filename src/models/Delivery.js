const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema({
  orderId: { type: String, required: true, index: true },
  customer: { type: String, required: true },
  address: { type: String, required: true },
  driver: { type: String, required: true },
  phone: { type: String, required: true },
  notes: { type: String, default: '' },
  items: { type: Number, default: 0 },
  status: { type: String, enum: ['pending', 'in_transit', 'delivered', 'failed'], default: 'pending', index: true },
  estimatedTime: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Delivery', deliverySchema);
