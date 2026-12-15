const Order = require('../models/Order');
const { AppError } = require('./helpers');
const { emitTo } = require('./io');

// Allowed forward-only steps
const NEXT = {
  placed: 'preparing',
  preparing: 'ready',
  ready: 'out_for_delivery',
  out_for_delivery: 'delivered',
};

function assertTransition(from, to) {
  if (NEXT[from] !== to) throw new AppError(`Cannot change status from ${from} to ${to}`, 400);
}

// Validates the transition, saves it, appends history and notifies via socket
async function updateOrderStatus(order, to, by) {
  assertTransition(order.status, to);
  order.status = to;
  order.statusHistory.push({ status: to, at: new Date(), by });
  await order.save();
  emitTo(`order:${order._id}`, 'order:status', { orderId: order._id, status: to, at: new Date() });
  if (to === 'ready') {
    emitTo('riders', 'order:new-available', { orderId: order._id });
  }
  return order;
}

module.exports = { NEXT, assertTransition, updateOrderStatus, Order };
