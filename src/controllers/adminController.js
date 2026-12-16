const Restaurant = require('../models/Restaurant');
const Item = require('../models/Item');
const User = require('../models/User');
const Order = require('../models/Order');
const { AppError, asyncHandler, ok, pick } = require('../utils/helpers');
const { updateOrderStatus } = require('../utils/orderStatus');

const RESTAURANT_FIELDS = ['name', 'description', 'image', 'cuisine', 'address', 'location', 'deliveryFee', 'isActive', 'i18n'];
const ITEM_FIELDS = ['restaurant', 'name', 'description', 'price', 'image', 'category', 'isVeg', 'isAvailable', 'i18n'];

const pageParams = (q) => {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const normalizeCuisine = (body) => {
  if (typeof body.cuisine === 'string') body.cuisine = body.cuisine.split(',').map((s) => s.trim()).filter(Boolean);
};

// ---- Restaurants ----
exports.createRestaurant = asyncHandler(async (req, res) => {
  normalizeCuisine(req.body);
  const restaurant = await Restaurant.create(pick(req.body, RESTAURANT_FIELDS));
  ok(res, { restaurant }, 'Restaurant created', 201);
});

exports.listRestaurants = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (req.query.q) filter.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [restaurants, total] = await Promise.all([
    Restaurant.find(filter).sort('-createdAt').skip(skip).limit(limit),
    Restaurant.countDocuments(filter),
  ]);
  ok(res, { restaurants, page, pages: Math.ceil(total / limit), total });
});

exports.updateRestaurant = asyncHandler(async (req, res) => {
  normalizeCuisine(req.body);
  const restaurant = await Restaurant.findByIdAndUpdate(req.params.id, pick(req.body, RESTAURANT_FIELDS), {
    new: true,
    runValidators: true,
  });
  if (!restaurant) throw new AppError('Restaurant not found', 404);
  ok(res, { restaurant }, 'Restaurant updated');
});

// Soft delete: the restaurant is hidden from the public list but past orders keep working
exports.deleteRestaurant = asyncHandler(async (req, res) => {
  const restaurant = await Restaurant.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!restaurant) throw new AppError('Restaurant not found', 404);
  ok(res, { restaurant }, 'Restaurant deleted');
});

// ---- Items ----
exports.createItem = asyncHandler(async (req, res) => {
  const body = pick(req.body, ITEM_FIELDS);
  if (!body.restaurant) throw new AppError('Restaurant is required');
  const exists = await Restaurant.exists({ _id: body.restaurant });
  if (!exists) throw new AppError('Restaurant not found', 404);
  const item = await Item.create(body);
  ok(res, { item }, 'Item created', 201);
});

exports.listItems = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (req.query.restaurant) filter.restaurant = req.query.restaurant;
  if (req.query.q) filter.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [items, total] = await Promise.all([
    Item.find(filter).populate('restaurant', 'name i18n').sort('-createdAt').skip(skip).limit(limit),
    Item.countDocuments(filter),
  ]);
  ok(res, { items, page, pages: Math.ceil(total / limit), total });
});

exports.updateItem = asyncHandler(async (req, res) => {
  const body = pick(req.body, ITEM_FIELDS);
  if (body.restaurant && !(await Restaurant.exists({ _id: body.restaurant }))) throw new AppError('Restaurant not found', 404);
  const item = await Item.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
  if (!item) throw new AppError('Item not found', 404);
  ok(res, { item }, 'Item updated');
});

exports.deleteItem = asyncHandler(async (req, res) => {
  const item = await Item.findByIdAndDelete(req.params.id);
  if (!item) throw new AppError('Item not found', 404);
  ok(res, {}, 'Item deleted');
});

exports.toggleAvailability = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new AppError('Item not found', 404);
  item.isAvailable = !item.isAvailable;
  await item.save();
  ok(res, { item }, 'Availability updated');
});

// ---- Users ----
exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (['user', 'delivery', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  const [users, total] = await Promise.all([
    User.find(filter).sort('-createdAt').skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  ok(res, { users, page, pages: Math.ceil(total / limit), total });
});

// ---- Orders ----
exports.listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (Order.STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name phone')
      .populate('restaurant', 'name i18n')
      .populate('deliveryBoy', 'name phone')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  ok(res, { orders, page, pages: Math.ceil(total / limit), total });
});

// Admin may only move placed -> preparing -> ready
exports.setOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['preparing', 'ready'].includes(status)) throw new AppError('Admin can only set preparing or ready');
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found', 404);
  await updateOrderStatus(order, status, 'admin');
  ok(res, { order }, 'Order status updated');
});
