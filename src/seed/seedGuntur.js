// Guntur restaurants and dishes in English, Hindi and Telugu, plus a customer and a delivery account.
//   node src/seed/seedGuntur.js            add anything that is missing
//   node src/seed/seedGuntur.js --reset    FIRST delete all restaurants, dishes, carts and orders (accounts are kept)
// New account passwords are saved to server/.env.demo-accounts (git-ignored), never printed.
// Photos are hotlinked from Wikimedia Commons (freely licensed).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Item = require('../models/Item');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const PHOTOS = require('./photos.json');

const photo = (key) => {
  if (!PHOTOS[key]) throw new Error(`No photo for ${key}`);
  return PHOTOS[key];
};

// [English, Hindi, Telugu]
const CATEGORIES = {
  meals: ['Meals', 'भोजन', 'భోజనం'],
  rice: ['Rice', 'चावल', 'అన్నం వంటకాలు'],
  curries: ['Curries', 'करी', 'కూరలు'],
  biryani: ['Biryani', 'बिरयानी', 'బిర్యానీ'],
  starters: ['Starters', 'स्टार्टर', 'స్టార్టర్లు'],
  sides: ['Sides', 'साइड डिश', 'సైడ్ డిష్‌లు'],
  desserts: ['Desserts', 'मिठाई', 'డెజర్ట్‌లు'],
  tiffins: ['Tiffins', 'नाश्ता', 'టిఫిన్లు'],
  drinks: ['Drinks', 'पेय', 'పానీయాలు'],
  chinese: ['Chinese', 'चाइनीज़', 'చైనీస్'],
  fastfood: ['Fast Food', 'फ़ास्ट फ़ूड', 'ఫాస్ట్ ఫుడ్'],
  snacks: ['Snacks', 'स्नैक्स', 'స్నాక్స్'],
  sweets: ['Sweets', 'मिठाइयाँ', 'స్వీట్లు'],
};

// Dish: [price, category, isVeg, photo, [name en, hi, te], [description en, hi, te]]
const RESTAURANTS = [
  {
    name: ['Guntur Spice Kitchen', 'गुंटूर स्पाइस किचन', 'గుంటూరు స్పైస్ కిచెన్'],
    description: ['Guntur-style Andhra meals and curries cooked the traditional way.', 'पारंपरिक तरीके से बना गुंटूर शैली का आंध्रा भोजन और करी।', 'సంప్రదాయ పద్ధతిలో వండిన గుంటూరు శైలి ఆంధ్రా భోజనం మరియు కూరలు.'],
    cuisine: [['Andhra', 'South Indian'], ['आंध्रा', 'दक्षिण भारतीय'], ['ఆంధ్రా', 'దక్షిణ భారతీయ']],
    address: ['Brodipet 3rd Line, Guntur 522002', 'ब्रॉडीपेट तीसरी लाइन, गुंटूर 522002', 'బ్రాడీపేట 3వ లైన్, గుంటూరు 522002'],
    location: { lat: 16.3008, lng: 80.4428 }, deliveryFee: 30, photo: 'Vegetarian Andhra Meal.jpg',
    items: [
      [160, 'meals', true, 'Vegetarian Andhra Meal.jpg', ['Andhra Veg Meals', 'आंध्रा वेज थाली', 'ఆంధ్రా వెజ్ భోజనం'], ['Rice with sambar, rasam, curries, pickle and curd.', 'चावल के साथ सांभर, रसम, करी, अचार और दही।', 'అన్నంతో సాంబార్, రసం, కూరలు, పచ్చడి, పెరుగు.']],
      [170, 'curries', true, 'Gutti vankaya curry.jpg', ['Gutti Vankaya Curry', 'भरवां बैंगन करी', 'గుత్తి వంకాయ కూర'], ['Stuffed brinjal in a peanut and sesame masala.', 'मूंगफली और तिल के मसाले में भरवां बैंगन।', 'వేరుశనగ, నువ్వుల మసాలాతో నింపిన వంకాయలు.']],
      [140, 'curries', true, 'wiki:Bhindi fry', ['Bendakaya Masala', 'भिंडी मसाला', 'బెండకాయ మసాలా'], ['Okra cooked with onion, tomato and spices.', 'प्याज़, टमाटर और मसालों के साथ पकी भिंडी।', 'ఉల్లి, టమాటా, మసాలాలతో వండిన బెండకాయ.']],
      [110, 'rice', true, 'wiki:Pulihora', ['Pulihora', 'इमली चावल', 'పులిహోర'], ['Tangy tamarind rice with peanuts and curry leaves.', 'मूंगफली और करी पत्ते वाले खट्टे इमली चावल।', 'వేరుశనగలు, కరివేపాకుతో పుల్లని చింతపండు అన్నం.']],
      [90, 'rice', true, 'wiki:Curd rice', ['Curd Rice', 'दही चावल', 'దద్దోజనం'], ['Cool curd rice with a mustard seed tempering.', 'राई के तड़के वाले ठंडे दही चावल।', 'ఆవాల తాలింపుతో చల్లని పెరుగు అన్నం.']],
      [240, 'starters', false, 'Dry Chilli Chicken (15912782091).jpg', ['Guntur Chilli Chicken', 'गुंटूर चिली चिकन', 'గుంటూరు చిల్లీ చికెన్'], ['Spicy dry chicken tossed with Guntur chillies.', 'गुंटूर मिर्च के साथ तीखा सूखा चिकन।', 'గుంటూరు మిరపకాయలతో కారంగా వేయించిన చికెన్.']],
    ],
  },
  {
    name: ['Amaravati Biryani House', 'अमरावती बिरयानी हाउस', 'అమరావతి బిర్యానీ హౌస్'],
    description: ['Dum biryanis, starters and royal desserts.', 'दम बिरयानी, स्टार्टर और शाही मिठाइयाँ।', 'దమ్ బిర్యానీలు, స్టార్టర్లు మరియు రాజసమైన డెజర్ట్‌లు.'],
    cuisine: [['Biryani', 'Mughlai'], ['बिरयानी', 'मुग़लई'], ['బిర్యానీ', 'మొఘలాయ్']],
    address: ['Arundelpet 5th Line, Guntur 522002', 'अरुंडेलपेट पाँचवीं लाइन, गुंटूर 522002', 'అరండల్‌పేట 5వ లైన్, గుంటూరు 522002'],
    location: { lat: 16.3062, lng: 80.441 }, deliveryFee: 35, photo: 'wiki:Biryani',
    items: [
      [230, 'biryani', false, 'wiki:Hyderabadi biryani', ['Hyderabadi Chicken Biryani', 'हैदराबादी चिकन बिरयानी', 'హైదరాబాదీ చికెన్ బిర్యానీ'], ['Basmati rice layered with marinated chicken and dum cooked.', 'मसालेदार चिकन के साथ परतों में दम पर पका बासमती चावल।', 'మసాలా చికెన్‌తో పొరలుగా దమ్ చేసిన బాస్మతి బియ్యం.']],
      [190, 'biryani', true, 'Vegetable Biryani IMG 001.jpg', ['Veg Biryani', 'वेज बिरयानी', 'వెజ్ బిర్యానీ'], ['Seasonal vegetables and fragrant spices.', 'मौसमी सब्ज़ियाँ और खुशबूदार मसाले।', 'కాలానుగుణ కూరగాయలు, సువాసన మసాలాలు.']],
      [210, 'starters', false, 'wiki:Chicken 65', ['Chicken 65', 'चिकन 65', 'చికెన్ 65'], ['Crispy fried chicken with curry leaves.', 'करी पत्ते वाला कुरकुरा तला चिकन।', 'కరివేపాకుతో కరకరలాడే వేయించిన చికెన్.']],
      [200, 'starters', true, 'wiki:Paneer tikka', ['Paneer Tikka', 'पनीर टिक्का', 'పనీర్ టిక్కా'], ['Char-grilled paneer in a spiced curd marinade.', 'मसालेदार दही में लिपटा भुना पनीर।', 'మసాలా పెరుగులో నానబెట్టి కాల్చిన పనీర్.']],
      [90, 'sides', true, 'wiki:Mirchi ka salan', ['Mirchi ka Salan', 'मिर्ची का सालन', 'మిర్చి కా సాలన్'], ['Tangy chilli and peanut gravy for biryani.', 'बिरयानी के लिए मिर्च और मूंगफली की खट्टी ग्रेवी।', 'బిర్యానీకి మిరప, వేరుశనగ పుల్లని గ్రేవీ.']],
      [110, 'desserts', true, 'wiki:Double ka meetha', ['Double ka Meetha', 'डबल का मीठा', 'డబుల్ కా మీఠా'], ['Bread pudding soaked in saffron milk.', 'केसर दूध में भीगी ब्रेड की मिठाई।', 'కుంకుమపువ్వు పాలలో నానిన బ్రెడ్ స్వీట్.']],
      [130, 'desserts', true, 'wiki:Qubani ka meetha', ['Qubani ka Meetha', 'ख़ुबानी का मीठा', 'ఖుబానీ కా మీఠా'], ['Slow cooked apricot dessert topped with cream.', 'क्रीम के साथ धीमी आँच पर पकी ख़ुबानी की मिठाई।', 'క్రీమ్‌తో నెమ్మదిగా వండిన ఆప్రికాట్ స్వీట్.']],
    ],
  },
  {
    name: ['Tiffin Tales', 'टिफ़िन टेल्स', 'టిఫిన్ టేల్స్'],
    description: ['Fresh dosas, idlis and filter coffee all day.', 'दिन भर ताज़ा डोसा, इडली और फ़िल्टर कॉफ़ी।', 'రోజంతా తాజా దోసెలు, ఇడ్లీలు మరియు ఫిల్టర్ కాఫీ.'],
    cuisine: [['South Indian', 'Breakfast'], ['दक्षिण भारतीय', 'नाश्ता'], ['దక్షిణ భారతీయ', 'అల్పాహారం']],
    address: ['Lakshmipuram Main Road, Guntur 522007', 'लक्ष्मीपुरम मेन रोड, गुंटूर 522007', 'లక్ష్మీపురం మెయిన్ రోడ్, గుంటూరు 522007'],
    location: { lat: 16.3198, lng: 80.4343 }, deliveryFee: 20, photo: 'Idli Dosa with sambar.jpg',
    items: [
      [90, 'tiffins', true, 'wiki:Masala dosa', ['Masala Dosa', 'मसाला डोसा', 'మసాలా దోసె'], ['Crisp dosa with spiced potato filling.', 'मसालेदार आलू भरा कुरकुरा डोसा।', 'మసాలా బంగాళాదుంపతో కరకరలాడే దోసె.']],
      [85, 'tiffins', true, 'wiki:Pesarattu', ['Pesarattu', 'पेसरट्टू (मूंग दाल डोसा)', 'పెసరట్టు'], ['Green gram dosa, an Andhra breakfast favourite.', 'हरी मूंग का डोसा, आंध्रा का पसंदीदा नाश्ता।', 'పెసలతో చేసే దోసె, ఆంధ్రా వారి ఇష్టమైన అల్పాహారం.']],
      [60, 'tiffins', true, 'wiki:Idli', ['Idli Sambar', 'इडली सांभर', 'ఇడ్లీ సాంబార్'], ['Soft idlis with hot sambar.', 'गरम सांभर के साथ नरम इडली।', 'వేడి సాంబార్‌తో మెత్తని ఇడ్లీలు.']],
      [70, 'tiffins', true, 'wiki:Medu vada', ['Medu Vada', 'मेदू वड़ा', 'మినప గారెలు'], ['Crunchy lentil vadas.', 'कुरकुरे उड़द दाल के वड़े।', 'కరకరలాడే మినప గారెలు.']],
      [85, 'tiffins', true, 'wiki:Pongal (dish)', ['Ven Pongal', 'वेन पोंगल', 'వెన్ పొంగల్'], ['Rice and moong dal with ghee and pepper.', 'घी और काली मिर्च वाला चावल-मूंग दाल।', 'నెయ్యి, మిరియాలతో బియ్యం, పెసరపప్పు వంటకం.']],
      [70, 'tiffins', true, 'wiki:Upma', ['Upma', 'उपमा', 'ఉప్మా'], ['Soft semolina upma with vegetables.', 'सब्ज़ियों वाला नरम सूजी उपमा।', 'కూరగాయలతో మెత్తని రవ్వ ఉప్మా.']],
      [95, 'tiffins', true, 'wiki:Uttapam', ['Uttapam', 'उत्तपम', 'ఊతప్పం'], ['Thick dosa topped with onion and chilli.', 'प्याज़ और मिर्च वाला मोटा डोसा।', 'ఉల్లి, మిర్చితో మందపాటి దోసె.']],
      [40, 'drinks', true, 'wiki:Indian filter coffee', ['Filter Coffee', 'फ़िल्टर कॉफ़ी', 'ఫిల్టర్ కాఫీ'], ['Strong South Indian filter coffee.', 'कड़क दक्षिण भारतीय फ़िल्टर कॉफ़ी।', 'ఘాటైన దక్షిణ భారత ఫిల్టర్ కాఫీ.']],
    ],
  },
  {
    name: ['Spicy Bites', 'स्पाइसी बाइट्स', 'స్పైసీ బైట్స్'],
    description: ['Indo-Chinese favourites, burgers and pizzas.', 'इंडो-चाइनीज़ पसंदीदा व्यंजन, बर्गर और पिज़्ज़ा।', 'ఇండో-చైనీస్ వంటకాలు, బర్గర్లు మరియు పిజ్జాలు.'],
    cuisine: [['Chinese', 'Fast Food'], ['चाइनीज़', 'फ़ास्ट फ़ूड'], ['చైనీస్', 'ఫాస్ట్ ఫుడ్']],
    address: ['Kothapet Main Road, Guntur 522001', 'कोत्तापेट मेन रोड, गुंटूर 522001', 'కొత్తపేట మెయిన్ రోడ్, గుంటూరు 522001'],
    location: { lat: 16.2993, lng: 80.4585 }, deliveryFee: 25, photo: 'wiki:Chilli chicken',
    items: [
      [140, 'chinese', true, 'Vegetable fried rice from Kerala.jpg', ['Veg Fried Rice', 'वेज फ्राइड राइस', 'వెజ్ ఫ్రైడ్ రైస్'], ['Wok tossed rice with vegetables.', 'सब्ज़ियों के साथ कड़ाही में भुना चावल।', 'కూరగాయలతో వేయించిన అన్నం.']],
      [220, 'chinese', false, 'wiki:Chow mein', ['Prawn & Meat Noodles', 'झींगा और मीट नूडल्स', 'రొయ్యలు, మాంసం నూడుల్స్'], ['Stir fried noodles with prawns and meat.', 'झींगा और मीट के साथ भुने नूडल्स।', 'రొయ్యలు, మాంసంతో వేయించిన నూడుల్స్.']],
      [150, 'starters', true, 'Gobi manchurian.jpg', ['Gobi Manchurian', 'गोभी मंचूरियन', 'గోబీ మంచూరియా'], ['Crispy cauliflower in Manchurian sauce.', 'मंचूरियन सॉस में कुरकुरी गोभी।', 'మంచూరియా సాస్‌లో కరకరలాడే కాలీఫ్లవర్.']],
      [180, 'starters', true, 'Chilly Paneer 01.jpg', ['Chilli Paneer', 'चिली पनीर', 'చిల్లీ పనీర్'], ['Paneer tossed with capsicum and chilli sauce.', 'शिमला मिर्च और चिली सॉस वाला पनीर।', 'క్యాప్సికమ్, చిల్లీ సాస్‌తో పనీర్.']],
      [130, 'starters', true, 'wiki:Spring roll', ['Spring Rolls', 'स्प्रिंग रोल', 'స్ప్రింగ్ రోల్స్'], ['Crispy rolls with a savoury filling.', 'नमकीन भरावन वाले कुरकुरे रोल।', 'రుచికరమైన మసాలా నింపిన కరకరలాడే రోల్స్.']],
      [120, 'starters', true, 'wiki:Momo (food)', ['Momos', 'मोमोज़', 'మోమోలు'], ['Steamed dumplings with a spicy chutney.', 'तीखी चटनी के साथ भाप में पके मोमो।', 'కారం చట్నీతో ఆవిరిపై ఉడికించిన మోమోలు.']],
      [199, 'fastfood', true, 'wiki:Pizza Margherita', ['Margherita Pizza', 'मार्गेरिटा पिज़्ज़ा', 'మార్గరీటా పిజ్జా'], ['Tomato, mozzarella and basil.', 'टमाटर, मोज़रेला चीज़ और तुलसी।', 'టమాటా, మొజరెల్లా చీజ్, తులసి.']],
      [149, 'fastfood', false, 'wiki:Hamburger', ['Classic Burger', 'क्लासिक बर्गर', 'క్లాసిక్ బర్గర్'], ['Juicy meat patty with lettuce and tomato.', 'सलाद पत्ते और टमाटर वाला रसीला मीट पैटी बर्गर।', 'లెట్యూస్, టమాటాతో జ్యుసీ మాంసం బర్గర్.']],
    ],
  },
  {
    name: ['Sri Lakshmi Snacks & Sweets', 'श्री लक्ष्मी स्नैक्स एंड स्वीट्स', 'శ్రీ లక్ష్మి స్నాక్స్ & స్వీట్స్'],
    description: ['Guntur street snacks and traditional sweets.', 'गुंटूर के स्ट्रीट स्नैक्स और पारंपरिक मिठाइयाँ।', 'గుంటూరు వీధి చిరుతిళ్ళు మరియు సంప్రదాయ స్వీట్లు.'],
    cuisine: [['Snacks', 'Sweets'], ['स्नैक्स', 'मिठाइयाँ'], ['స్నాక్స్', 'స్వీట్లు']],
    address: ['Pattabhipuram, Guntur 522006', 'पट्टाभिपुरम, गुंटूर 522006', 'పట్టాభిపురం, గుంటూరు 522006'],
    location: { lat: 16.3085, lng: 80.451 }, deliveryFee: 20, photo: 'Jalebi PK013.jpg',
    items: [
      [60, 'snacks', true, 'wiki:Mirchi Bajji', ['Mirchi Bajji', 'मिर्ची बज्जी', 'మిర్చి బజ్జీ'], ['Chillies dipped in gram flour batter and fried.', 'बेसन में लपेटकर तली हुई मिर्च।', 'శనగపిండిలో ముంచి వేయించిన మిరపకాయలు.']],
      [50, 'snacks', true, 'wiki:Punugulu', ['Punugulu', 'पुनुगुलु', 'పునుగులు'], ['Fluffy fried batter balls with chutney.', 'चटनी के साथ तले हुए फूले पकौड़े।', 'చట్నీతో మెత్తగా వేయించిన పునుగులు.']],
      [60, 'snacks', true, 'wiki:Pakora', ['Onion Pakodi', 'प्याज़ पकौड़ी', 'ఉల్లిపాయ పకోడీ'], ['Crispy onion fritters.', 'कुरकुरी प्याज़ की पकौड़ी।', 'కరకరలాడే ఉల్లిపాయ పకోడీలు.']],
      [40, 'snacks', true, 'wiki:Samosa', ['Samosa', 'समोसा', 'సమోసా'], ['Flaky pastry with a spiced filling.', 'मसालेदार भरावन वाला खस्ता समोसा।', 'మసాలా నింపిన కరకరలాడే సమోసా.']],
      [90, 'sweets', true, 'Jalebi PK013.jpg', ['Jalebi', 'जलेबी', 'జిలేబీ'], ['Crisp spirals soaked in sugar syrup.', 'चाशनी में डूबी कुरकुरी जलेबी।', 'చక్కెర పాకంలో నానిన కరకరలాడే జిలేబీ.']],
      [100, 'sweets', true, 'Boondi laddoo.JPG', ['Boondi Laddu', 'बूंदी लड्डू', 'బూందీ లడ్డూ'], ['Gram flour pearls bound with ghee and sugar.', 'घी और चीनी से बंधे बूंदी के लड्डू।', 'నెయ్యి, చక్కెరతో కట్టిన బూందీ లడ్డూలు.']],
      [120, 'sweets', true, 'wiki:Mysore pak', ['Mysore Pak', 'मैसूर पाक', 'మైసూర్ పాక్'], ['Rich sweet of ghee, sugar and gram flour.', 'घी, चीनी और बेसन की स्वादिष्ट मिठाई।', 'నెయ్యి, చక్కెర, శనగపిండితో చేసిన స్వీట్.']],
      [150, 'sweets', true, 'wiki:Pootharekulu', ['Pootharekulu', 'पूतरेकुलु', 'పూతరేకులు'], ['Paper-thin Andhra sweet with ghee and jaggery.', 'घी और गुड़ वाली कागज़ जैसी पतली आंध्रा मिठाई।', 'నెయ్యి, బెల్లంతో కాగితంలా పలుచని ఆంధ్రా స్వీట్.']],
      [80, 'sweets', true, 'wiki:Gulab jamun', ['Gulab Jamun', 'गुलाब जामुन', 'గులాబ్ జామూన్'], ['Soft milk dumplings in rose syrup.', 'गुलाब की चाशनी में नरम गुलाब जामुन।', 'గులాబీ పాకంలో మెత్తని గులాబ్ జామూన్లు.']],
    ],
  },
];

const ACCOUNTS = [
  { name: 'Ravi Kumar', email: 'customer@foodgo.demo', role: 'user', phone: '9000000011' },
  { name: 'Suresh Babu', email: 'rider@foodgo.demo', role: 'delivery', phone: '9000000012' },
];

async function ensureAccounts() {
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
  return created;
}

(async () => {
  if (!env.mongoUri) throw new Error('MONGO_URI is not set in server/.env');
  await mongoose.connect(env.mongoUri);

  if (process.argv.includes('--reset')) {
    for (const M of [Order, Cart, Item, Restaurant]) {
      const { deletedCount } = await M.deleteMany({});
      console.log(`Deleted ${deletedCount} ${M.modelName} documents`);
    }
  }

  const created = await ensureAccounts();
  let newRestaurants = 0;
  let newItems = 0;
  for (const r of RESTAURANTS) {
    let restaurant = await Restaurant.findOne({ name: r.name[0] });
    if (!restaurant) {
      restaurant = await Restaurant.create({
        name: r.name[0],
        description: r.description[0],
        cuisine: r.cuisine[0],
        address: r.address[0],
        location: r.location,
        deliveryFee: r.deliveryFee,
        image: photo(r.photo),
        i18n: {
          hi: { name: r.name[1], description: r.description[1], cuisine: r.cuisine[1], address: r.address[1] },
          te: { name: r.name[2], description: r.description[2], cuisine: r.cuisine[2], address: r.address[2] },
        },
      });
      newRestaurants++;
    }
    for (const [price, cat, isVeg, key, name, description] of r.items) {
      if (await Item.findOne({ restaurant: restaurant._id, name: name[0] })) continue;
      const category = CATEGORIES[cat];
      await Item.create({
        restaurant: restaurant._id,
        name: name[0],
        description: description[0],
        category: category[0],
        price,
        isVeg,
        image: photo(key),
        i18n: {
          hi: { name: name[1], description: description[1], category: category[1] },
          te: { name: name[2], description: description[2], category: category[2] },
        },
      });
      newItems++;
    }
  }

  console.log(`Accounts created: ${created.map((a) => a.email).join(', ') || 'none (already exist)'}`);
  console.log(`New restaurants: ${newRestaurants}, new items: ${newItems}`);
  console.log(`Totals: users=${await User.countDocuments()}, restaurants=${await Restaurant.countDocuments()}, items=${await Item.countDocuments()}, orders=${await Order.countDocuments()}`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
