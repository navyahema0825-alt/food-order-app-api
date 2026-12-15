// Idempotent seed: safe to run many times. Creates demo accounts, restaurants and food.
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Item = require('../models/Item');

const ACCOUNTS = [
  { name: 'Demo Admin', email: 'admin@demo.com', password: 'Admin@123', role: 'admin', phone: '9000000001' },
  { name: 'Demo User', email: 'user@demo.com', password: 'User@123', role: 'user', phone: '9000000002' },
  { name: 'Demo User 2', email: 'user2@demo.com', password: 'User@123', role: 'user', phone: '9000000003' },
  { name: 'Rider One', email: 'rider1@demo.com', password: 'Rider@123', role: 'delivery', phone: '9000000004' },
  { name: 'Rider Two', email: 'rider2@demo.com', password: 'Rider@123', role: 'delivery', phone: '9000000005' },
];

const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=60`;

const RESTAURANTS = [
  {
    name: 'Spice Garden', cuisine: ['Indian', 'North Indian'], address: 'Anna Nagar, Chennai',
    location: { lat: 13.085, lng: 80.2101 }, deliveryFee: 30, description: 'Classic North Indian curries and breads.',
    image: img('photo-1517248135467-4c7edcad34c4'),
    items: [
      ['Paneer Butter Masala', 220, 'Main Course', true, 'photo-1631452180519-c014fe946bc7'],
      ['Butter Naan', 45, 'Breads', true, null],
      ['Chicken Biryani', 260, 'Rice', false, 'photo-1563379091339-03b21ab4a4f8'],
      ['Dal Tadka', 150, 'Main Course', true, 'photo-1546833999-b9f581a1996d'],
    ],
  },
  {
    name: 'Pizza Palace', cuisine: ['Italian', 'Pizza'], address: 'T Nagar, Chennai',
    location: { lat: 13.0418, lng: 80.2341 }, deliveryFee: 40, description: 'Wood-fired pizzas and pastas.',
    image: img('photo-1513104890138-7c749659a591'),
    items: [
      ['Margherita Pizza', 249, 'Pizza', true, 'photo-1574071318508-1cdbab80d002'],
      ['Pepperoni Pizza', 329, 'Pizza', false, 'photo-1628840042765-356cda07504e'],
      ['Penne Alfredo', 229, 'Pasta', true, 'photo-1621996346565-e3dbc646d9a9'],
      ['Garlic Bread', 99, 'Sides', true, null],
    ],
  },
  {
    name: 'Burger Barn', cuisine: ['American', 'Fast Food'], address: 'Adyar, Chennai',
    location: { lat: 13.0067, lng: 80.2573 }, deliveryFee: 25, description: 'Juicy burgers, fries and shakes.',
    image: img('photo-1550547660-d9450f859349'),
    items: [
      ['Classic Veg Burger', 129, 'Burgers', true, 'photo-1520072959219-c595dc870360'],
      ['Chicken Cheese Burger', 179, 'Burgers', false, 'photo-1568901346375-23c9450c58cd'],
      ['French Fries', 89, 'Sides', true, 'photo-1573080496219-bb080dd4f877'],
      ['Chocolate Shake', 119, 'Drinks', true, 'photo-1572490122747-3968b75cc699'],
    ],
  },
];

async function runSeed() {
  for (const a of ACCOUNTS) {
    const exists = await User.findOne({ email: a.email });
    if (!exists) await User.create(a);
  }
  for (const r of RESTAURANTS) {
    const { items, ...data } = r;
    let restaurant = await Restaurant.findOne({ name: data.name });
    if (!restaurant) restaurant = await Restaurant.create(data);
    for (const [name, price, category, isVeg, photo] of items) {
      const exists = await Item.findOne({ restaurant: restaurant._id, name });
      if (!exists) await Item.create({ restaurant: restaurant._id, name, price, category, isVeg, image: photo ? img(photo) : undefined });
    }
  }
  console.log('Seed complete. Demo logins:');
  ACCOUNTS.forEach((a) => console.log(`  ${a.role.padEnd(9)} ${a.email}  /  ${a.password}`));
}

if (require.main === module) {
  connectDB()
    .then(runSeed)
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}

module.exports = { runSeed };
