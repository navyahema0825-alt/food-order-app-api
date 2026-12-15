require('dotenv').config();

const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev_only_secret',
  jwtExpires: process.env.JWT_EXPIRES || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  // CLIENT_URL may hold several comma-separated origins (e.g. local + Vercel)
  clientOrigins: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, '')),
  // Lets the simulated (mock) payment work in production for demos when Razorpay keys are not set
  demoPayments: process.env.DEMO_PAYMENTS === 'true',
  seedOnStart: process.env.SEED_ON_START === 'true',
  cloudinary: {
    name: process.env.CLOUDINARY_CLOUD_NAME,
    key: process.env.CLOUDINARY_API_KEY,
    secret: process.env.CLOUDINARY_API_SECRET,
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
  },
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
  },
};

env.hasCloudinary = !!(env.cloudinary.name && env.cloudinary.key && env.cloudinary.secret);
env.hasRazorpay = !!(env.razorpay.keyId && env.razorpay.keySecret);
env.hasSmtp = !!(env.smtp.user && env.smtp.pass);

if (env.isProd && env.jwtSecret === 'dev_only_secret') {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = env;
