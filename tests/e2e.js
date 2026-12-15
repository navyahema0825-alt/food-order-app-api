// End-to-end API test. Run with the server up:  node tests/e2e.js
// Uses the seeded demo accounts. Re-runnable (registers throwaway users with random emails).
const { io } = require('socket.io-client');
const BASE = process.env.BASE || 'http://localhost:5000';

let passed = 0;
let failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
};

class Client {
  constructor() { this.cookie = ''; }
  async req(method, path, body, raw) {
    const res = await fetch(BASE + '/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of set) {
      const [pair] = c.split(';');
      if (pair.startsWith('token=')) this.cookie = pair.endsWith('=') ? '' : pair;
    }
    const json = await res.json().catch(() => ({}));
    return { status: res.status, ...json, raw: res };
  }
  get(p) { return this.req('GET', p); }
  post(p, b) { return this.req('POST', p, b || {}); }
  patch(p, b) { return this.req('PATCH', p, b || {}); }
  del(p) { return this.req('DELETE', p); }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const anon = new Client(), admin = new Client(), user = new Client(), rider = new Client(), rider2 = new Client();
  const rand = Math.random().toString(36).slice(2, 8);

  console.log('Core');
  check('health', (await anon.get('/health')).ok === true);
  check('unknown route 404', (await anon.get('/nope')).status === 404);

  console.log('Auth');
  let r = await anon.post('/auth/register', { name: 'T', email: `t_${rand}@x.com`, password: '123456', role: 'admin' });
  check('register 201', r.status === 201);
  check('role admin ignored', r.data.user.role === 'user');
  check('no password in response', !('password' in r.data.user));
  check('duplicate email 409', (await anon.post('/auth/register', { name: 'T', email: `t_${rand}@x.com`, password: '123456' })).status === 409);
  check('bad email 400', (await anon.post('/auth/register', { name: 'T', email: 'bad', password: '123456' })).status === 400);
  check('short password 400', (await anon.post('/auth/register', { name: 'T', email: `s_${rand}@x.com`, password: '123' })).status === 400);
  check('login wrong password 401', (await anon.post('/auth/login', { email: 'user@demo.com', password: 'wrong' })).status === 401);
  check('nosql injection blocked', (await anon.post('/auth/login', { email: { $gt: '' }, password: { $gt: '' } })).status === 400);
  check('me without token 401', (await new Client().get('/auth/me')).status === 401);

  check('admin login', (await admin.post('/auth/login', { email: 'admin@demo.com', password: 'Admin@123' })).status === 200);
  check('user login', (await user.post('/auth/login', { email: 'user@demo.com', password: 'User@123' })).status === 200);
  check('rider login', (await rider.post('/auth/login', { email: 'rider1@demo.com', password: 'Rider@123' })).status === 200);
  check('rider2 login', (await rider2.post('/auth/login', { email: 'rider2@demo.com', password: 'Rider@123' })).status === 200);
  r = await user.get('/auth/me');
  check('me returns user', r.data.user.email === 'user@demo.com');
  check('user blocked from admin route 403', (await user.get('/admin/users')).status === 403);
  check('rider blocked from cart 403', (await rider.get('/cart')).status === 403);

  console.log('Password reset');
  check('forgot unknown email generic 200', (await anon.post('/auth/forgot-password', { email: 'nobody@x.com' })).status === 200);
  check('reset with bad token 400', (await anon.post('/auth/reset-password', { resetToken: 'x', newPassword: '123456' })).status === 400);
  check('verify without otp 400', (await anon.post('/auth/verify-otp', { email: 'user2@demo.com', otp: '123456' })).status === 400);

  console.log('Admin: restaurants and items');
  r = await admin.post('/admin/restaurants', { name: `Test Resto ${rand}`, address: 'Chennai', cuisine: 'Indian, Test', location: { lat: 13.05, lng: 80.25 }, deliveryFee: 20 });
  check('create restaurant 201', r.status === 201);
  const resto = r.data.restaurant;
  check('cuisine split into array', Array.isArray(resto.cuisine) && resto.cuisine.length === 2);
  check('user cannot create restaurant', (await user.post('/admin/restaurants', { name: 'x', address: 'y' })).status === 403);
  check('invalid restaurant 400', (await admin.post('/admin/restaurants', { name: '' })).status === 400);
  r = await admin.post('/admin/items', { restaurant: resto._id, name: 'Test Dish', price: 100, category: 'Main' });
  check('create item 201', r.status === 201);
  const item = r.data.item;
  check('negative price 400', (await admin.post('/admin/items', { restaurant: resto._id, name: 'Bad', price: -5 })).status === 400);
  check('bad restaurant id 404', (await admin.post('/admin/items', { restaurant: '64b000000000000000000000', name: 'Bad', price: 5 })).status === 404);
  r = await admin.patch(`/admin/items/${item._id}`, { price: 120 });
  check('update item', r.data.item.price === 120);
  r = await admin.patch(`/admin/items/${item._id}/availability`);
  check('toggle availability off', r.data.item.isAvailable === false);
  r = await admin.patch(`/admin/items/${item._id}/availability`);
  check('toggle availability on', r.data.item.isAvailable === true);
  r = await admin.get('/admin/users?role=delivery');
  check('admin list riders', r.data.users.length >= 2 && r.data.users.every((u) => u.role === 'delivery' && !('password' in u)));

  console.log('Browse');
  r = await anon.get('/restaurants?q=spice');
  check('search restaurants', r.data.restaurants.length >= 1);
  r = await anon.get(`/restaurants/${resto._id}`);
  check('restaurant detail has menu', r.data.items.length === 1);
  r = await anon.get('/items?q=biryani');
  check('search dishes', r.data.items.length >= 1);

  console.log('Cart');
  r = await anon.get('/restaurants');
  const spice = r.data.restaurants.find((x) => x.name === 'Spice Garden');
  const spiceMenu = (await anon.get(`/restaurants/${spice._id}`)).data.items;
  const naan = spiceMenu.find((i) => i.name === 'Butter Naan');
  const paneer = spiceMenu.find((i) => i.name === 'Paneer Butter Masala');
  await user.del('/cart');
  r = await user.post('/cart/items', { itemId: naan._id, qty: 2 });
  check('add to cart', r.status === 200 && r.data.cart.items.length === 1);
  r = await user.post('/cart/items', { itemId: naan._id, qty: 1 });
  check('qty merges', r.data.cart.items[0].qty === 3);
  r = await user.post('/cart/items', { itemId: item._id, qty: 1 });
  check('different restaurant 409', r.status === 409 && r.code === 'DIFFERENT_RESTAURANT');
  await user.post('/cart/items', { itemId: paneer._id, qty: 1 });
  r = await user.get('/cart');
  check('totals computed on server', r.data.cart.subtotal === 45 * 3 + 220 && r.data.cart.total === 45 * 3 + 220 + 30, JSON.stringify(r.data.cart));
  r = await user.patch(`/cart/items/${paneer._id}`, { qty: 0 });
  check('qty 0 removes', r.data.cart.items.length === 1);

  console.log('Payment and order');
  const addr = { text: 'Test address, Chennai', lat: 13.06, lng: 80.24 };
  check('payment without address 400', (await user.post('/payments/razorpay/create', {})).status === 400);
  r = await user.post('/payments/razorpay/create', { address: addr });
  check('create payment', r.status === 200 && r.data.amount === (45 * 3 + 30) * 100, JSON.stringify(r));
  const pay = r.data;
  check('bad signature rejected', (await user.post('/payments/razorpay/verify', { razorpay_order_id: pay.orderId, razorpay_payment_id: 'pay_1', razorpay_signature: 'bad', address: addr })).status === 400);
  check('cart untouched after failed verify', (await user.get('/cart')).data.cart.items.length === 1);
  const payId = `pay_${rand}`;
  r = await user.post('/payments/razorpay/verify', { razorpay_order_id: pay.orderId, razorpay_payment_id: payId, razorpay_signature: pay.mock ? 'mock_signature' : 'x', address: addr });
  check('verify creates order', r.status === 201 && r.data.order.status === 'placed');
  const order = r.data.order;
  check('order total from server', order.pricing.total === 165);
  check('cart cleared after order', (await user.get('/cart')).data.cart.items.length === 0);
  await user.post('/cart/items', { itemId: naan._id, qty: 1 });
  r = await user.post('/payments/razorpay/verify', { razorpay_order_id: pay.orderId, razorpay_payment_id: payId, razorpay_signature: 'mock_signature', address: addr });
  check('payment replay rejected 409', r.status === 409);
  await user.del('/cart');

  console.log('Order access control');
  check('user sees own order', (await user.get(`/orders/${order._id}`)).status === 200);
  const other = new Client();
  await other.post('/auth/login', { email: 'user2@demo.com', password: 'User@123' });
  check("other user cannot see order", (await other.get(`/orders/${order._id}`)).status === 404);
  r = await user.get('/orders/my');
  check('order history', r.data.orders.some((o) => o._id === order._id));

  console.log('Sockets + order flow');
  const mk = (c) => { const s = io(BASE, { extraHeaders: { Cookie: c.cookie }, transports: ['websocket'] }); s.ready = new Promise((res) => s.on('connect', res)); return s; };
  const userSock = mk(user), riderSock = mk(rider), rider2Sock = mk(rider2);
  const noAuth = io(BASE, { transports: ['websocket'], reconnection: false });
  const rejected = await new Promise((res) => { noAuth.on('connect_error', () => res(true)); setTimeout(() => res(false), 3000); });
  check('socket without token rejected', rejected);
  const otherSock = mk(other);
  await Promise.all([userSock, riderSock, rider2Sock, otherSock].map((s) => s.ready));
  const emit = (s, ev, p) => new Promise((res) => s.emit(ev, p, res));
  check('customer joins order room', (await emit(userSock, 'order:join', order._id)).ok);
  check('other user denied order room', !(await emit(otherSock, 'order:join', order._id)).ok);

  const events = [];
  userSock.on('order:status', (e) => events.push(['status', e.status]));
  userSock.on('order:location', (e) => events.push(['loc', e.lat]));
  userSock.on('order:accepted', () => events.push(['accepted']));
  let newAvailable = false;
  riderSock.on('order:new-available', () => (newAvailable = true));

  check('rider cannot see placed order', !(await rider.get('/delivery/available')).data.orders.some((o) => o._id === order._id));
  check('cannot skip to ready', (await admin.patch(`/admin/orders/${order._id}/status`, { status: 'ready' })).status === 400);
  check('admin -> preparing', (await admin.patch(`/admin/orders/${order._id}/status`, { status: 'preparing' })).status === 200);
  check('admin -> ready', (await admin.patch(`/admin/orders/${order._id}/status`, { status: 'ready' })).status === 200);
  await wait(300);
  check('riders notified of new order', newAvailable);
  check('rider sees ready order', (await rider.get('/delivery/available')).data.orders.some((o) => o._id === order._id));
  check('user cannot use rider api', (await user.get('/delivery/available')).status === 403);

  const [a1, a2] = await Promise.all([rider.post(`/delivery/orders/${order._id}/accept`), rider2.post(`/delivery/orders/${order._id}/accept`)]);
  check('exactly one rider wins accept', [a1.status, a2.status].sort().join() === '200,409', `${a1.status},${a2.status}`);
  const winner = a1.status === 200 ? rider : rider2;
  const loser = a1.status === 200 ? rider2 : rider;
  const winnerSock = a1.status === 200 ? riderSock : rider2Sock;
  check('loser cannot update status', (await loser.patch(`/delivery/orders/${order._id}/status`, { status: 'out_for_delivery' })).status === 404);
  check('cannot deliver before out_for_delivery', (await winner.patch(`/delivery/orders/${order._id}/status`, { status: 'delivered' })).status === 400);
  check('rider -> out_for_delivery', (await winner.patch(`/delivery/orders/${order._id}/status`, { status: 'out_for_delivery' })).status === 200);

  await emit(winnerSock, 'order:join', order._id);
  winnerSock.emit('rider:location', { orderId: order._id, lat: 13.055, lng: 80.245 });
  await wait(400);
  check('user receives live rider location', events.some((e) => e[0] === 'loc' && e[1] === 13.055));
  const loserSock = a1.status === 200 ? rider2Sock : riderSock;
  loserSock.emit('rider:location', { orderId: order._id, lat: 1, lng: 1 });
  await wait(300);
  check('non-assigned rider location ignored', !events.some((e) => e[0] === 'loc' && e[1] === 1));

  check('rider -> delivered', (await winner.patch(`/delivery/orders/${order._id}/status`, { status: 'delivered' })).status === 200);
  await wait(300);
  const statuses = events.filter((e) => e[0] === 'status').map((e) => e[1]);
  check('user got live status events', statuses.join() === 'preparing,ready,out_for_delivery,delivered', statuses.join());
  check('user got accepted event', events.some((e) => e[0] === 'accepted'));
  r = await winner.get('/delivery/orders/history');
  check('rider history has order', r.data.orders.some((o) => o._id === order._id));
  r = await user.get(`/orders/${order._id}`);
  check('order delivered with full history', r.data.order.status === 'delivered' && r.data.order.statusHistory.length === 5);

  console.log('Upload');
  const fd = new FormData();
  fd.append('image', new Blob([Buffer.from('R0lGODlhAQABAAAAACw=', 'base64')], { type: 'image/gif' }), 't.gif');
  let up = await fetch(BASE + '/api/upload', { method: 'POST', headers: { Cookie: admin.cookie }, body: fd });
  check('image upload 201', up.status === 201, String(up.status));
  const fd2 = new FormData();
  fd2.append('image', new Blob(['%PDF'], { type: 'application/pdf' }), 't.pdf');
  up = await fetch(BASE + '/api/upload', { method: 'POST', headers: { Cookie: admin.cookie }, body: fd2 });
  check('pdf upload rejected 400', up.status === 400, String(up.status));

  console.log('Cleanup');
  await admin.del(`/admin/items/${item._id}`);
  check('delete restaurant (soft)', (await admin.del(`/admin/restaurants/${resto._id}`)).status === 200);
  check('deleted restaurant hidden', (await anon.get(`/restaurants/${resto._id}`)).status === 404);
  check('logout', (await user.post('/auth/logout')).status === 200);
  check('me after logout 401', (await user.get('/auth/me')).status === 401);

  [userSock, riderSock, rider2Sock, otherSock].forEach((s) => s.close());
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
