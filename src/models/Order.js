const mongoose = require('mongoose');
const i18n = require('./i18n');

const STATUSES = ['placed', 'preparing', 'ready', 'out_for_delivery', 'delivered'];

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    items: [
      {
        _id: false,
        item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
        name: String,
        i18n,
        price: Number,
        qty: Number,
      },
    ],
    address: {
      text: { type: String, required: true },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    pricing: { subtotal: Number, deliveryFee: Number, total: Number },
    payment: {
      razorpayOrderId: String,
      // sparse unique index prevents replaying the same payment
      paymentId: { type: String, unique: true, sparse: true },
      status: { type: String, enum: ['paid', 'pending', 'failed'], default: 'paid' },
    },
    status: { type: String, enum: STATUSES, default: 'placed', index: true },
    statusHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now }, by: String }],
    deliveryBoy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    riderLocation: { lat: Number, lng: Number, at: Date },
  },
  { timestamps: true }
);

orderSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Order', orderSchema);
