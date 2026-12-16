const mongoose = require('mongoose');
const i18n = require('./i18n');

const itemSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: [true, 'Item name is required'], trim: true },
    description: { type: String, trim: true },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    image: String,
    category: { type: String, trim: true, default: 'General' },
    isVeg: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    i18n,
  },
  { timestamps: true }
);

itemSchema.index({ name: 'text', category: 'text' });

module.exports = mongoose.model('Item', itemSchema);
