const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

// Block Mongo operator injection like {"email": {"$gt": ""}}
app.use((req, res, next) => {
  const bad = (o) =>
    o && typeof o === 'object' && Object.keys(o).some((k) => k.startsWith('$') || k.includes('.') || bad(o[k]));
  if (bad(req.body) || bad(req.query)) return res.status(400).json({ success: false, message: 'Invalid input' });
  next();
});

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
