const Cart = require('../models/Cart');
const Item = require('../models/Item');
const Restaurant = require('../models/Restaurant');
const { AppError, asyncHandler, ok } = require('../utils/helpers');
const { calculateTotals } = require('../utils/pricing');

// Builds the cart response with live prices from the DB
async function buildCart(userId) {
  const cart = await Cart.findOne({ user: userId }).populate('items.item').populate('restaurant', 'name image deliveryFee i18n');
  if (!cart || !cart.items.length) {
    return { restaurant: null, items: [], subtotal: 0, deliveryFee: 0, total: 0 };
  }
  const lines = cart.items
    .filter((l) => l.item)
    .map((l) => ({
      item: l.item._id,
      name: l.item.name,
      i18n: l.item.i18n,
      image: l.item.image,
      price: l.item.price,
      isAvailable: l.item.isAvailable,
      qty: l.qty,
      lineTotal: l.item.price * l.qty,
    }));
  const totals = calculateTotals(lines, cart.restaurant ? cart.restaurant.deliveryFee : 0);
  return { restaurant: cart.restaurant, items: lines, ...totals };
}

exports.buildCart = buildCart;

exports.getCart = asyncHandler(async (req, res) => ok(res, { cart: await buildCart(req.user._id) }));

exports.addItem = asyncHandler(async (req, res) => {
  const { itemId } = req.body;
  const qty = Math.max(parseInt(req.body.qty) || 1, 1);
  const item = await Item.findById(itemId);
  if (!item) throw new AppError('Item not found', 404);
  if (!item.isAvailable) throw new AppError('Item is currently unavailable', 400);
  const restaurant = await Restaurant.findOne({ _id: item.restaurant, isActive: true });
  if (!restaurant) throw new AppError('Restaurant is not available', 400);

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) cart = new Cart({ user: req.user._id, items: [] });

  if (cart.items.length && cart.restaurant && String(cart.restaurant) !== String(item.restaurant)) {
    // The client shows "clear cart?" and calls DELETE /cart, then retries
    return res.status(409).json({ success: false, message: 'Cart has items from another restaurant', code: 'DIFFERENT_RESTAURANT' });
  }
  cart.restaurant = item.restaurant;
  const line = cart.items.find((l) => String(l.item) === String(item._id));
  if (line) line.qty = Math.min(line.qty + qty, 50);
  else cart.items.push({ item: item._id, qty: Math.min(qty, 50) });
  await cart.save();
  ok(res, { cart: await buildCart(req.user._id) }, 'Added to cart');
});

exports.updateItem = asyncHandler(async (req, res) => {
  const qty = parseInt(req.body.qty);
  if (!Number.isInteger(qty) || qty < 0 || qty > 50) throw new AppError('Quantity must be between 0 and 50');
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) throw new AppError('Cart is empty', 404);
  const idx = cart.items.findIndex((l) => String(l.item) === req.params.itemId);
  if (idx === -1) throw new AppError('Item not in cart', 404);
  if (qty === 0) cart.items.splice(idx, 1);
  else cart.items[idx].qty = qty;
  if (!cart.items.length) cart.restaurant = null;
  await cart.save();
  ok(res, { cart: await buildCart(req.user._id) }, 'Cart updated');
});

exports.clearCart = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], restaurant: null });
  ok(res, { cart: await buildCart(req.user._id) }, 'Cart cleared');
});
