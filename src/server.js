const http = require('http');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');
const { initSockets } = require('./sockets');
const User = require('./models/User');
const { runSeed } = require('./seed/seed');

(async () => {
  try {
    await connectDB();
    // Dev convenience: with the built-in dev database, seed demo data on first run
    if ((!env.mongoUri || env.seedOnStart) && (await User.countDocuments()) === 0) await runSeed();
    const server = http.createServer(app);
    initSockets(server);
    server.listen(env.port, () => console.log(`API running on http://localhost:${env.port}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();
