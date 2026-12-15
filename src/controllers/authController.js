const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const User = require('../models/User');
const Otp = require('../models/Otp');
const { AppError, asyncHandler, ok, setAuthCookie, cookieOptions, signToken } = require('../utils/helpers');
const { sendMail } = require('../utils/mailer');

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');

exports.register = asyncHandler(async (req, res) => {
  const name = str(req.body.name);
  const email = str(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const phone = str(req.body.phone);
  if (!name) throw new AppError('Name is required');
  if (!EMAIL_RE.test(email)) throw new AppError('Valid email is required');
  if (password.length < 6) throw new AppError('Password must be at least 6 characters');
  // Only user and delivery can self-register. Admin is created by the seed script.
  const role = req.body.role === 'delivery' ? 'delivery' : 'user';

  if (await User.findOne({ email })) throw new AppError('Email already registered', 409);
  const user = await User.create({ name, email, password, phone, role });
  setAuthCookie(res, user._id);
  ok(res, { user: user.toSafe(), token: signToken(user._id) }, 'Registered', 201);
});

exports.login = asyncHandler(async (req, res) => {
  const email = str(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!EMAIL_RE.test(email) || !password) throw new AppError('Email and password are required');
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw new AppError('Invalid email or password', 401);
  // Optional: the login screen lets people pick who they are; reject if the account has a different role
  const wanted = req.body.role;
  if (['user', 'delivery', 'admin'].includes(wanted) && user.role !== wanted) {
    const label = { user: 'a customer', delivery: 'a delivery partner', admin: 'an admin' }[wanted];
    throw new AppError(`This account is not ${label} account`, 403);
  }
  setAuthCookie(res, user._id);
  ok(res, { user: user.toSafe(), token: signToken(user._id) }, 'Logged in');
});

exports.logout = asyncHandler(async (req, res) => {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie('token', opts);
  ok(res, {}, 'Logged out');
});

exports.me = asyncHandler(async (req, res) => ok(res, { user: req.user.toSafe() }));

exports.google = asyncHandler(async (req, res) => {
  if (!env.googleClientId) throw new AppError('Google login is not configured on the server', 501);
  const idToken = str(req.body.credential || req.body.idToken);
  if (!idToken) throw new AppError('Google credential is required');
  let payload;
  try {
    const client = new OAuth2Client(env.googleClientId);
    const ticket = await client.verifyIdToken({ idToken, audience: env.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw new AppError('Invalid Google token', 401);
  }
  if (!payload.email || !payload.email_verified) throw new AppError('Google email not verified', 401);
  const email = payload.email.toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: payload.name || email.split('@')[0],
      email,
      password: crypto.randomBytes(24).toString('hex'),
      googleId: payload.sub,
      avatar: payload.picture,
      role: req.body.role === 'delivery' ? 'delivery' : 'user',
    });
  }
  setAuthCookie(res, user._id);
  ok(res, { user: user.toSafe(), token: signToken(user._id) }, 'Logged in with Google');
});

// ---- Password reset with email OTP ----
exports.forgotPassword = asyncHandler(async (req, res) => {
  const email = str(req.body.email).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new AppError('Valid email is required');
  const generic = 'If that email is registered, an OTP has been sent';

  const user = await User.findOne({ email });
  if (!user) return ok(res, {}, generic); // do not reveal whether the email exists

  const existing = await Otp.findOne({ email });
  if (existing && Date.now() - existing.createdAt.getTime() < 60 * 1000) {
    throw new AppError('Please wait a minute before requesting another OTP', 429);
  }
  const otp = String(crypto.randomInt(100000, 1000000));
  await Otp.findOneAndUpdate(
    { email },
    { otpHash: await bcrypt.hash(otp, 8), attempts: 0, createdAt: new Date(), expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
    { upsert: true, new: true }
  );
  await sendMail({
    to: email,
    subject: 'Your password reset OTP',
    text: `Your OTP is ${otp}. It expires in 10 minutes.`,
    html: `<p>Your OTP is <b style="font-size:20px">${otp}</b>. It expires in 10 minutes.</p>`,
  });
  ok(res, {}, generic);
});

exports.verifyOtp = asyncHandler(async (req, res) => {
  const email = str(req.body.email).toLowerCase();
  const otp = str(String(req.body.otp || ''));
  const record = await Otp.findOne({ email });
  if (!record) throw new AppError('OTP expired or not requested', 400);
  if (record.attempts >= 5) {
    await record.deleteOne();
    throw new AppError('Too many attempts. Request a new OTP', 429);
  }
  if (!(await bcrypt.compare(otp, record.otpHash))) {
    record.attempts += 1;
    await record.save();
    throw new AppError('Invalid OTP', 400);
  }
  const user = await User.findOne({ email }).select('+password');
  if (!user) throw new AppError('User not found', 404);
  await record.deleteOne();
  // The secret includes the current password hash, so the token stops working after a reset (single use)
  const resetToken = jwt.sign({ email, purpose: 'reset' }, env.jwtSecret + user.password, { expiresIn: '10m' });
  ok(res, { resetToken }, 'OTP verified');
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { resetToken, newPassword } = req.body;
  if (typeof resetToken !== 'string' || typeof newPassword !== 'string') throw new AppError('Reset token and new password are required');
  if (newPassword.length < 6) throw new AppError('Password must be at least 6 characters');
  const decoded = jwt.decode(resetToken);
  if (!decoded || decoded.purpose !== 'reset' || typeof decoded.email !== 'string') throw new AppError('Invalid reset token', 400);
  const user = await User.findOne({ email: decoded.email }).select('+password');
  if (!user) throw new AppError('Invalid reset token', 400);
  try {
    jwt.verify(resetToken, env.jwtSecret + user.password);
  } catch {
    throw new AppError('Reset token is invalid or expired', 400);
  }
  user.password = newPassword;
  await user.save();
  ok(res, {}, 'Password reset successful');
});
