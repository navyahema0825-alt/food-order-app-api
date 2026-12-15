const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
    items: [
      {
        _id: false,
        item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
        qty: { type: Number, required: true, min: 1, max: 50 },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);
