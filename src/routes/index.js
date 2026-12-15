const router = require('express').Router();
const { protect, requireRole } = require('../middleware/auth');
const { uploadMiddleware, saveImage } = require('../utils/upload');
const { AppError, asyncHandler, ok } = require('../utils/helpers');
const auth = require('../controllers/authController');
const admin = require('../controllers/adminController');
const pub = require('../controllers/publicController');
const cart = require('../controllers/cartController');
const orders = require('../controllers/orderController');
const delivery = require('../controllers/deliveryController');

router.get('/health', (req, res) => res.json({ ok: true }));
router.get('/config', orders.paymentConfig);

// Auth
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', protect, auth.me);
router.post('/auth/google', auth.google);
router.post('/auth/forgot-password', auth.forgotPassword);
router.post('/auth/verify-otp', auth.verifyOtp);
router.post('/auth/reset-password', auth.resetPassword);

// Upload (admin)
router.post(
  '/upload',
  protect,
  requireRole('admin'),
  uploadMiddleware,
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError('Image file is required (field name: image)');
    ok(res, await saveImage(req.file, req), 'Uploaded', 201);
  })
);

// Public browse
router.get('/restaurants', pub.listRestaurants);
router.get('/restaurants/:id', pub.getRestaurant);
router.get('/items', pub.listItems);

// Cart (user)
router.use('/cart', protect, requireRole('user'));
router.get('/cart', cart.getCart);
router.post('/cart/items', cart.addItem);
router.patch('/cart/items/:itemId', cart.updateItem);
router.delete('/cart', cart.clearCart);

// Payments and orders (user)
router.post('/payments/razorpay/create', protect, requireRole('user'), orders.createPayment);
router.post('/payments/razorpay/verify', protect, requireRole('user'), orders.verifyPayment);
router.get('/orders/my', protect, requireRole('user'), orders.myOrders);
router.get('/orders/:id', protect, orders.getOrder);

// Admin
const adminOnly = [protect, requireRole('admin')];
router.get('/admin/restaurants', adminOnly, admin.listRestaurants);
router.post('/admin/restaurants', adminOnly, admin.createRestaurant);
router.patch('/admin/restaurants/:id', adminOnly, admin.updateRestaurant);
router.delete('/admin/restaurants/:id', adminOnly, admin.deleteRestaurant);
router.get('/admin/items', adminOnly, admin.listItems);
router.post('/admin/items', adminOnly, admin.createItem);
router.patch('/admin/items/:id/availability', adminOnly, admin.toggleAvailability);
router.patch('/admin/items/:id', adminOnly, admin.updateItem);
router.delete('/admin/items/:id', adminOnly, admin.deleteItem);
router.get('/admin/users', adminOnly, admin.listUsers);
router.get('/admin/orders', adminOnly, admin.listOrders);
router.patch('/admin/orders/:id/status', adminOnly, admin.setOrderStatus);

// Delivery boy
const riderOnly = [protect, requireRole('delivery')];
router.get('/delivery/available', riderOnly, delivery.available);
router.get('/delivery/orders/active', riderOnly, delivery.active);
router.get('/delivery/orders/history', riderOnly, delivery.history);
router.post('/delivery/orders/:id/accept', riderOnly, delivery.accept);
router.patch('/delivery/orders/:id/status', riderOnly, delivery.setStatus);

module.exports = router;
