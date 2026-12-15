const jwt = require('jsonwebtoken');
const env = require('../config/env');

class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const ok = (res, data = {}, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, message, data });

const signToken = (id) => jwt.sign({ id }, env.jwtSecret, { expiresIn: env.jwtExpires });

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const setAuthCookie = (res, userId) => res.cookie('token', signToken(userId), cookieOptions());

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// Keep only whitelisted keys from an object
const pick = (obj, keys) =>
  keys.reduce((acc, k) => {
    if (obj[k] !== undefined) acc[k] = obj[k];
    return acc;
  }, {});

module.exports = { AppError, asyncHandler, ok, signToken, setAuthCookie, cookieOptions, isNum, pick };
