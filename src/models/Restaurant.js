const mongoose = require('mongoose');
const i18n = require('./i18n');

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Restaurant name is required'], trim: true },
    description: { type: String, trim: true },
    image: String,
    cuisine: [String],
    address: { type: String, required: [true, 'Address is required'], trim: true },
    location: { lat: Number, lng: Number },
    deliveryFee: { type: Number, default: 30, min: 0 },
    isActive: { type: Boolean, default: true },
    i18n,
  },
  { timestamps: true }
);

restaurantSchema.index({ name: 'text', cuisine: 'text' });

module.exports = mongoose.model('Restaurant', restaurantSchema);
