const Restaurant = require('../models/Restaurant');
const Item = require('../models/Item');
const { AppError, asyncHandler, ok } = require('../utils/helpers');

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.listRestaurants = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 50);
  const filter = { isActive: true };
  if (req.query.q) {
    const re = new RegExp(esc(req.query.q), 'i');
    filter.$or = ['name', 'cuisine', 'i18n.hi.name', 'i18n.te.name', 'i18n.hi.cuisine', 'i18n.te.cuisine'].map((f) => ({ [f]: re }));
  }
  const [restaurants, total] = await Promise.all([
    Restaurant.find(filter).sort('-createdAt').skip((page - 1) * limit).limit(limit),
    Restaurant.countDocuments(filter),
  ]);
  ok(res, { restaurants, page, pages: Math.ceil(total / limit), total });
});

exports.getRestaurant = asyncHandler(async (req, res) => {
  const restaurant = await Restaurant.findOne({ _id: req.params.id, isActive: true });
  if (!restaurant) throw new AppError('Restaurant not found', 404);
  const items = await Item.find({ restaurant: restaurant._id }).sort('category name');
  ok(res, { restaurant, items });
});

exports.listItems = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 50);
  const activeIds = await Restaurant.find({ isActive: true }).distinct('_id');
  const filter = { restaurant: { $in: activeIds } };
  if (req.query.q) {
    const re = new RegExp(esc(req.query.q), 'i');
    filter.$or = ['name', 'i18n.hi.name', 'i18n.te.name'].map((f) => ({ [f]: re }));
  }
  const items = await Item.find(filter).populate('restaurant', 'name i18n').limit(limit);
  ok(res, { items });
});
