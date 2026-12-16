const Order = require('../models/Order');
const { AppError, asyncHandler, ok } = require('../utils/helpers');
const { updateOrderStatus } = require('../utils/orderStatus');
const { emitTo } = require('../utils/io');

const withRefs = (q) => q.populate('restaurant', 'name address location image i18n').populate('user', 'name phone');

exports.available = asyncHandler(async (req, res) => {
  const orders = await withRefs(Order.find({ status: 'ready', deliveryBoy: null })).sort('createdAt');
  ok(res, { orders });
});

// Atomic: only one rider can win. The filter makes the update fail if someone else already took it.
exports.accept = asyncHandler(async (req, res) => {
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, status: 'ready', deliveryBoy: null },
    { deliveryBoy: req.user._id },
    { new: true }
  );
  if (!order) {
    const exists = await Order.exists({ _id: req.params.id });
    throw new AppError(exists ? 'Order was already taken or is not ready' : 'Order not found', exists ? 409 : 404);
  }
  emitTo(`order:${order._id}`, 'order:accepted', { orderId: order._id, deliveryBoy: { name: req.user.name, phone: req.user.phone } });
  emitTo('riders', 'order:accepted', { orderId: order._id });
  ok(res, { order: await withRefs(Order.findById(order._id)) }, 'Order accepted');
});

exports.setStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['out_for_delivery', 'delivered'].includes(status)) throw new AppError('Rider can only set out_for_delivery or delivered');
  const order = await Order.findOne({ _id: req.params.id, deliveryBoy: req.user._id });
  if (!order) throw new AppError('Order not found', 404);
  await updateOrderStatus(order, status, 'delivery');
  ok(res, { order: await withRefs(Order.findById(order._id)) }, 'Order status updated');
});

exports.active = asyncHandler(async (req, res) => {
  const orders = await withRefs(
    Order.find({ deliveryBoy: req.user._id, status: { $in: ['ready', 'out_for_delivery'] } })
  ).sort('-updatedAt');
  ok(res, { orders });
});

exports.history = asyncHandler(async (req, res) => {
  const orders = await withRefs(Order.find({ deliveryBoy: req.user._id, status: 'delivered' })).sort('-updatedAt').limit(50);
  ok(res, { orders });
});
