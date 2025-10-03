const mongoose = require('mongoose');

const poultryBatchSchema = new mongoose.Schema({
  batchNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  farm: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Farm',
    required: true
  },
  poultryType: {
    type: String,
    required: true,
    enum: ['broiler', 'layer', 'turkey', 'duck', 'other']
  },
  breed: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  startDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  expectedEndDate: {
    type: Date,
    required: true
  },
  currentWeight: {
    type: Number,
    default: 0
  },
  targetWeight: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'cancelled'],
    default: 'active'
  },
  notes: {
    type: String,
    trim: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  mortalityRate: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  feedConsumption: [{
    date: Date,
    amount: Number,
    feedType: String
  }],
  healthRecords: [{
    date: Date,
    notes: String,
    medication: String,
    symptoms: [String],
    treatment: String
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
poultryBatchSchema.index({ farm: 1, status: 1 });
poultryBatchSchema.index({ startDate: -1 });

// Virtual for batch age in days
poultryBatchSchema.virtual('ageInDays').get(function() {
  const diffTime = Math.abs(new Date() - this.startDate);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for remaining days
poultryBatchSchema.virtual('remainingDays').get(function() {
  if (!this.expectedEndDate) return null;
  const diffTime = Math.abs(this.expectedEndDate - new Date());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Pre-save hook to calculate mortality rate
poultryBatchSchema.pre('save', function(next) {
  if (this.isModified('mortalityRate') && this.quantity > 0) {
    this.mortalityRate = (this.mortalityRate / this.quantity) * 100;
  }
  next();
});

// Static method to get active batches
poultryBatchSchema.statics.findActiveBatches = function(farmId) {
  return this.find({ 
    farm: farmId, 
    status: 'active' 
  }).sort({ startDate: -1 });
};

// Instance method to add feed consumption
poultryBatchSchema.methods.addFeedConsumption = function(amount, feedType) {
  this.feedConsumption.push({
    date: new Date(),
    amount,
    feedType
  });
  return this.save();
};

// Instance method to add health record
poultryBatchSchema.methods.addHealthRecord = function(record) {
  this.healthRecords.push({
    date: new Date(),
    ...record
  });
  return this.save();
};

const PoultryBatch = mongoose.model('PoultryBatch', poultryBatchSchema);

module.exports = PoultryBatch;
