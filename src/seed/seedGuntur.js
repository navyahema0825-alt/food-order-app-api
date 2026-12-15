// Seeds Guntur (Andhra Pradesh) restaurants + food, and creates a customer and a delivery account.
// Idempotent: run it as often as you like. Uses MONGO_URI from server/.env.
//   node src/seed/seedGuntur.js
// New account passwords are generated and saved to server/.env.demo-accounts (git-ignored), never printed.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Item = require('../models/Item');

const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=60`;
const P = {
  interior: 'photo-1517248135467-4c7edcad34c4',
  burger: 'photo-1550547660-d9450f859349',
  pizza: 'photo-1513104890138-7c749659a591',
  paneer: 'photo-1631452180519-c014fe946bc7',
  dal: 'photo-1546833999-b9f581a1996d',
  biryani: 'photo-1563379091339-03b21ab4a4f8',
  pasta: 'photo-1621996346565-e3dbc646d9a9',
  fries: 'photo-1573080496219-bb080dd4f877',
  vegburger: 'photo-1520072959219-c595dc870360',
  chickenburger: 'photo-1568901346375-23c9450c58cd',
  shake: 'photo-1572490122747-3968b75cc699',
  margherita: 'photo-1574071318508-1cdbab80d002',
  pepperoni: 'photo-1628840042765-356cda07504e',
};

// Guntur city centre is about 16.3067 N, 80.4365 E
const RESTAURANTS = [
  {
    name: 'Guntur Spice Kitchen',
    cuisine: ['Andhra', 'South Indian'],
    description: 'Fiery Guntur-style Andhra meals, curries and pulusu cooked the traditional way.',
    address: 'Brodipet 3rd Line, Guntur, Andhra Pradesh 522002',
    location: { lat: 16.3008, lng: 80.4428 },
    deliveryFee: 30,
    image: img(P.interior),
    items: [
      ['Andhra Meals (Veg)', 160, 'Meals', true, P.dal, 'Rice, sambar, rasam, two curries, pickle, curd and papad.'],
      ['Gongura Chicken', 260, 'Non-Veg', false, P.biryani, 'Chicken cooked with tangy gongura leaves and Guntur chillies.'],
      ['Guntur Chilli Chicken', 240, 'Non-Veg', false, P.chickenburger, 'Spicy dry chilli chicken, a Guntur favourite.'],
      ['Gutti Vankaya Curry', 170, 'Curries', true, P.paneer, 'Stuffed brinjal in a peanut and sesame masala.'],
      ['Natu Kodi Pulusu', 280, 'Non-Veg', false, P.biryani, 'Country chicken stew in a tamarind gravy.'],
      ['Pappu Annam', 120, 'Meals', true, P.dal, 'Comforting dal rice with ghee and pickle.'],
    ],
  },
  {
    name: 'Amaravati Biryani House',
    cuisine: ['Biryani', 'Mughlai'],
    description: 'Dum biryanis and kebabs slow cooked in sealed handis.',
    address: 'Arundelpet 5th Line, Guntur, Andhra Pradesh 522002',
    location: { lat: 16.3062, lng: 80.441 },
    deliveryFee: 35,
    image: img(P.biryani),
    items: [
      ['Chicken Dum Biryani', 230, 'Biryani', false, P.biryani, 'Long grain basmati layered with marinated chicken.'],
      ['Mutton Biryani', 330, 'Biryani', false, P.biryani, 'Tender mutton pieces in a rich dum biryani.'],
      ['Veg Biryani', 190, 'Biryani', true, P.biryani, 'Seasonal vegetables and fragrant spices.'],
      ['Chicken 65', 210, 'Starters', false, P.chickenburger, 'Crispy deep fried chicken tossed with curry leaves.'],
      ['Mirchi ka Salan', 90, 'Sides', true, P.dal, 'Tangy peanut and sesame gravy to pair with biryani.'],
      ['Double ka Meetha', 110, 'Desserts', true, P.shake, 'Hyderabadi bread pudding soaked in saffron milk.'],
    ],
  },
  {
    name: 'Tiffin Tales',
    cuisine: ['South Indian', 'Breakfast'],
    description: 'Freshly made dosas, idlis and filter coffee all day.',
    address: 'Lakshmipuram Main Road, Guntur, Andhra Pradesh 522007',
    location: { lat: 16.3198, lng: 80.4343 },
    deliveryFee: 20,
    image: img(P.dal),
    items: [
      ['Masala Dosa', 90, 'Tiffins', true, P.paneer, 'Crisp dosa with a spiced potato filling and chutneys.'],
      ['Pesarattu with Upma', 100, 'Tiffins', true, P.dal, 'Green gram dosa stuffed with upma, a classic Andhra breakfast.'],
      ['Idli Sambar (3 pcs)', 60, 'Tiffins', true, P.dal, 'Soft idlis with hot sambar and coconut chutney.'],
      ['Medu Vada (2 pcs)', 70, 'Tiffins', true, P.fries, 'Crunchy lentil donuts with sambar.'],
      ['Ghee Pongal', 85, 'Tiffins', true, P.dal, 'Rice and moong dal cooked with ghee and pepper.'],
      ['Filter Coffee', 40, 'Drinks', true, P.shake, 'Strong South Indian filter coffee.'],
    ],
  },
  {
    name: 'Spicy Bites',
    cuisine: ['Chinese', 'Fast Food'],
    description: 'Indo-Chinese favourites, burgers and pizzas.',
    address: 'Kothapet Main Road, Guntur, Andhra Pradesh 522001',
    location: { lat: 16.2993, lng: 80.4585 },
    deliveryFee: 25,
    image: img(P.burger),
    items: [
      ['Veg Fried Rice', 140, 'Chinese', true, P.biryani, 'Wok tossed rice with crunchy vegetables.'],
      ['Chicken Noodles', 170, 'Chinese', false, P.pasta, 'Hakka noodles with chicken and spring onions.'],
      ['Gobi Manchurian', 150, 'Starters', true, P.fries, 'Crispy cauliflower in a spicy Manchurian sauce.'],
      ['Paneer Chilli', 180, 'Starters', true, P.paneer, 'Paneer cubes tossed with capsicum and chilli sauce.'],
      ['Classic Veg Burger', 99, 'Burgers', true, P.vegburger, 'Veg patty, lettuce, tomato and mayo.'],
      ['Chicken Cheese Burger', 149, 'Burgers', false, P.chickenburger, 'Juicy chicken patty with a slice of cheese.'],
      ['Margherita Pizza', 199, 'Pizza', true, P.margherita, 'Tomato, mozzarella and basil.'],
    ],
  },
  {
    name: 'Sri Lakshmi Snacks & Sweets',
    cuisine: ['Snacks', 'Sweets'],
    description: 'Guntur street snacks and traditional Andhra sweets.',
    address: 'Pattabhipuram, Guntur, Andhra Pradesh 522006',
    location: { lat: 16.3085, lng: 80.451 },
    deliveryFee: 20,
    image: img(P.fries),
    items: [
      ['Mirchi Bajji (4 pcs)', 60, 'Snacks', true, P.fries, 'Guntur chillies dipped in gram flour batter and fried.'],
      ['Punugulu', 50, 'Snacks', true, P.fries, 'Fluffy fried dosa batter balls with chutney.'],
      ['Onion Pakodi', 60, 'Snacks', true, P.fries, 'Crispy onion fritters.'],
      ['Jilebi (250 g)', 90, 'Sweets', true, P.shake, 'Crisp spirals soaked in sugar syrup.'],
      ['Boondi Laddu (4 pcs)', 100, 'Sweets', true, P.shake, 'Gram flour pearls bound with ghee and sugar.'],
      ['Kaja (250 g)', 110, 'Sweets', true, P.shake, 'Layered flaky sweet soaked in syrup.'],
    ],
  },
];

const ACCOUNTS = [
  { name: 'Ravi Kumar', email: 'customer@foodgo.demo', role: 'user', phone: '9000000011' },
  { name: 'Suresh Babu', email: 'rider@foodgo.demo', role: 'delivery', phone: '9000000012' },
];

(async () => {
  if (!env.mongoUri) throw new Error('MONGO_URI is not set in server/.env');
  await mongoose.connect(env.mongoUri);

  const created = [];
  for (const a of ACCOUNTS) {
    if (await User.findOne({ email: a.email })) continue;
    const password = crypto.randomBytes(9).toString('base64').replace(/[+/=]/g, 'x') + 'A1';
    await User.create({ ...a, password });
    created.push({ ...a, password });
  }
  if (created.length) {
    const file = path.join(__dirname, '../../.env.demo-accounts');
    const text = created.map((a) => `${a.role.toUpperCase()}_EMAIL=${a.email}\n${a.role.toUpperCase()}_PASSWORD=${a.password}\n`).join('');
    fs.appendFileSync(file, text, { mode: 0o600 });
    fs.chmodSync(file, 0o600);
  }

  let newRestaurants = 0;
  let newItems = 0;
  for (const r of RESTAURANTS) {
    const { items, ...data } = r;
    let restaurant = await Restaurant.findOne({ name: data.name });
    if (!restaurant) {
      restaurant = await Restaurant.create(data);
      newRestaurants++;
    }
    for (const [name, price, category, isVeg, photo, description] of items) {
      if (await Item.findOne({ restaurant: restaurant._id, name })) continue;
      await Item.create({ restaurant: restaurant._id, name, price, category, isVeg, description, image: img(photo) });
      newItems++;
    }
  }

  console.log(`Accounts created: ${created.map((a) => a.email).join(', ') || 'none (already exist)'}`);
  console.log(`New restaurants: ${newRestaurants}, new items: ${newItems}`);
  console.log(`Totals: users=${await User.countDocuments()}, restaurants=${await Restaurant.countDocuments()}, items=${await Item.countDocuments()}`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
