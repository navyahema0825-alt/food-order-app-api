const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Order = require('../models/Order');
const { setIO } = require('../utils/io');

// Tiny cookie header parser (avoids depending on a library's export names)
function parseCookies(header = '') {
  return header.split(';').reduce((acc, part) => {
    const i = part.indexOf('=');
    if (i > 0) acc[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    return acc;
  }, {});
}

function initSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.clientOrigins, credentials: true },
  });
  setIO(io);

  // Authenticate every connection with the same JWT used by the REST API
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies.token || (socket.handshake.auth && socket.handshake.auth.token);
      if (!token) return next(new Error('Not authenticated'));
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.id);
      if (!user) return next(new Error('Not authenticated'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Not authenticated'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket;
    if (user.role === 'delivery') socket.join('riders');

    // Join the room for one order, only if you are its customer, assigned rider or an admin
    socket.on('order:join', async (orderId, ack) => {
      try {
        const order = await Order.findById(orderId).select('user deliveryBoy');
        const uid = String(user._id);
        const allowed =
          order && (user.role === 'admin' || String(order.user) === uid || (order.deliveryBoy && String(order.deliveryBoy) === uid));
        if (!allowed) return ack && ack({ ok: false, message: 'Not allowed' });
        socket.join(`order:${orderId}`);
        ack && ack({ ok: true });
      } catch {
        ack && ack({ ok: false, message: 'Not allowed' });
      }
    });

    // Rider GPS ping: only the assigned rider, throttled to 1 per 2 seconds per order
    const last = new Map();
    socket.on('rider:location', async ({ orderId, lat, lng } = {}) => {
      if (user.role !== 'delivery' || typeof lat !== 'number' || typeof lng !== 'number') return;
      const now = Date.now();
      if (now - (last.get(orderId) || 0) < 2000) return;
      last.set(orderId, now);
      const order = await Order.findOneAndUpdate(
        { _id: orderId, deliveryBoy: user._id, status: { $in: ['ready', 'out_for_delivery'] } },
        { riderLocation: { lat, lng, at: new Date() } }
      ).select('_id');
      if (order) io.to(`order:${orderId}`).emit('order:location', { orderId, lat, lng, at: new Date() });
    });
  });

  return io;
}

module.exports = { initSockets };
