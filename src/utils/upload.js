const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const env = require('../config/env');
const { AppError } = require('./helpers');

if (env.hasCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinary.name,
    api_key: env.cloudinary.key,
    api_secret: env.cloudinary.secret,
  });
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(jpe?g|png|webp|gif)$/.test(file.mimetype)) {
      return cb(new AppError('Only image files (jpg, png, webp, gif) are allowed', 400));
    }
    cb(null, true);
  },
}).single('image');

// Returns a public URL for the uploaded buffer (Cloudinary, or local disk fallback in dev)
async function saveImage(file, req) {
  if (env.hasCloudinary) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({ folder: 'food-delivery' }, (err, result) =>
        err ? reject(err) : resolve({ url: result.secure_url, publicId: result.public_id })
      );
      stream.end(file.buffer);
    });
  }
  const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
  const name = `${crypto.randomBytes(8).toString('hex')}${ext}`;
  const dir = path.join(__dirname, '../../uploads');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), file.buffer);
  return { url: `${req.protocol}://${req.get('host')}/uploads/${name}`, publicId: name };
}

module.exports = { uploadMiddleware, saveImage };
