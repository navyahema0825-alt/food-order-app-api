const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB() {
  let uri = env.mongoUri;
  if (!uri) {
    if (env.isProd) throw new Error('MONGO_URI is required in production');
    // Dev fallback: a local persistent mongod managed by mongodb-memory-server
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = path.join(__dirname, '../../.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', port: 27018 },
    });
    uri = memoryServer.getUri('fooddelivery');
    console.log('[db] MONGO_URI not set: using local dev Mongo at', uri);
  }
  await mongoose.connect(uri);
  console.log('Mongo connected');
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectDB, disconnectDB };
