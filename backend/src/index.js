require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');

const { logger } = require('./utils/logger');
const { errorHandler } = require('./middleware/error');
const authRoutes = require('./routes/auth');
const streamRoutes = require('./routes/stream');
const timeRoutes = require('./routes/time');

const app = express();
app.set('trust proxy', true);

// ---------------- Security middleware ----------------
app.use(helmet());
app.use(compression());

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true
}));

// ---------------- CORS configuration ----------------
const allowedOrigins = [
  'https://cosmoguru.live',
  'http://localhost:3000', // dev
];

app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true
}));

// Make sure OPTIONS preflight always succeeds
app.options('*', cors());

// ---------------- Body parsing ----------------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  console.log('Real IP:', req.ip);
  console.log('X-Forwarded-For:', req.headers['x-forwarded-for']);
  console.log('X-Real-IP:', req.headers['x-real-ip']);
  next();
});

// ---------------- Routes ----------------
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/stream', streamRoutes);
app.use('/api/time', timeRoutes);

// ---------------- Error handling ----------------
app.use(errorHandler);

// ---------------- Startup ----------------
const port = process.env.PORT || 3000;

if (typeof PhusionPassenger !== 'undefined') {
  // Running under Passenger (Plesk handles HTTPS on :443)
  app.listen('passenger', () => {
    logger.info('Server running under Passenger');
  });
} else {
  // Running manually (local dev)
  app.listen(port, () => {
    logger.info(`Server running at http://localhost:${port}`);
  });
}

module.exports = { app, logger };