const mongoose = require('mongoose');

// Hindi and Telugu versions of the English text. Empty fields fall back to English in the app.
const text = new mongoose.Schema(
  { name: String, description: String, category: String, address: String, cuisine: [String] },
  { _id: false }
);

module.exports = new mongoose.Schema({ hi: text, te: text }, { _id: false });
