const crypto = require('crypto');
const Razorpay = require('razorpay');
const env = require('../config/env');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const { AppError, asyncHandler, ok, isNum } = require('../utils/helpers');
const { buildCart } = require('./cartController');

let razorpay = null;
const getRazorpay = () => {
  if (!razorpay) razorpay = new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret });
  return razorpay;
};

function parseAddress(a) {
  if (!a || typeof a.text !== 'string' || !a.text.trim()) throw new AppError('Delivery address is required');
  if (!isNum(a.lat) || !isNum(a.lng)) throw new AppError('Pick your location on the map');
  return { text: a.text.trim().slice(0, 300), lat: a.lat, lng: a.lng };
}

async function loadCheckoutCart(userId) {
  const cart = await buildCart(userId);
  if (!cart.items.length) throw new AppError('Your cart is empty');
  if (cart.items.some((l) => !l.isAvailable)) throw new AppError('Some items in your cart are unavailable. Please remove them');
  return cart;
}

// Step 1: create a Razorpay order for the amount the SERVER calculates from the cart
exports.createPayment = asyncHandler(async (req, res) => {
  parseAddress(req.body.address);
  const cart = await loadCheckoutCart(req.user._id);
  const amount = Math.round(cart.total * 100); // paise

  if (!env.hasRazorpay) {
    if (env.isProd && !env.demoPayments) throw new AppError('Payments are not configured', 503);
    // Dev fallback so the full flow can be tested before Razorpay keys exist
    return ok(res, { mock: true, orderId: `order_mock_${crypto.randomBytes(6).toString('hex')}`, amount, currency: 'INR', keyId: 'rzp_test_mock' });
  }
  const rzpOrder = await getRazorpay().orders.create({ amount, currency: 'INR', receipt: `rcpt_${Date.now()}` });
  ok(res, { mock: false, orderId: rzpOrder.id, amount: rzpOrder.amount, currency: rzpOrder.currency, keyId: env.razorpay.keyId });
});

// Step 2: verify the signature, then create the order from the server-side cart
exports.verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every((v) => typeof v === 'string' && v)) {
    throw new AppError('Payment details are missing');
  }
  const address = parseAddress(req.body.address);

  if (env.hasRazorpay) {
    const expected = crypto
      .createHmac('sha256', env.razorpay.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(razorpay_signature);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new AppError('Payment verification failed', 400);
  } else {
    if (env.isProd && !env.demoPayments) throw new AppError('Payments are not configured', 503);
    if (!razorpay_order_id.startsWith('order_mock_') || razorpay_signature !== 'mock_signature') {
      throw new AppError('Payment verification failed', 400);
    }
  }

  if (await Order.exists({ 'payment.paymentId': razorpay_payment_id })) throw new AppError('This payment was already used', 409);

  const cart = await loadCheckoutCart(req.user._id);
  const order = await Order.create({
    user: req.user._id,
    restaurant: cart.restaurant._id,
    items: cart.items.map((l) => ({ item: l.item, name: l.name, i18n: l.i18n, price: l.price, qty: l.qty })),
    address,
    pricing: { subtotal: cart.subtotal, deliveryFee: cart.deliveryFee, total: cart.total },
    payment: { razorpayOrderId: razorpay_order_id, paymentId: razorpay_payment_id, status: 'paid' },
    status: 'placed',
    statusHistory: [{ status: 'placed', at: new Date(), by: 'user' }],
  });
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], restaurant: null });
  ok(res, { order }, 'Order placed', 201);
});

const populateOrder = (q) =>
  q.populate('restaurant', 'name image address location i18n').populate('deliveryBoy', 'name phone').populate('user', 'name phone');

exports.myOrders = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
  const filter = { user: req.user._id };
  const [orders, total] = await Promise.all([
    populateOrder(Order.find(filter)).sort('-createdAt').skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  ok(res, { orders, page, pages: Math.ceil(total / limit), total });
});

// Visible to the customer, the assigned rider, or an admin
exports.getOrder = asyncHandler(async (req, res) => {
  const order = await populateOrder(Order.findById(req.params.id));
  if (!order) throw new AppError('Order not found', 404);
  const uid = String(req.user._id);
  const allowed =
    req.user.role === 'admin' ||
    String(order.user._id) === uid ||
    (order.deliveryBoy && String(order.deliveryBoy._id) === uid);
  if (!allowed) throw new AppError('Order not found', 404);
  ok(res, { order });
});

exports.paymentConfig = asyncHandler(async (req, res) =>
  ok(res, { mock: !env.hasRazorpay, google: !!env.googleClientId })
);
