// ============================================================
// STRIDE BACKEND — src/index.js
// Main Express server entry point
// ============================================================
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const { initDB } = require('./db/database');
const authRoutes = require('./routes/auth');
const workoutRoutes = require('./routes/workouts');
const gpsRoutes = require('./routes/gps');
const notificationRoutes = require('./routes/notifications');
const socialRoutes = require('./routes/social');
const aiRoutes = require('./routes/ai');
const waterRoutes = require('./routes/water');
const { scheduleCronJobs } = require('./services/cronService');

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Security Middleware ───────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  message: { error: 'Too many requests, please try again later.' }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many auth attempts, please try again later.' }
});
app.use('/api/', limiter);
app.use('/api/auth/', authLimiter);

// ─── Parsing Middleware ────────────────────────────────────
app.use(express.json({ limit: '10mb' })); // Allow GPS data payloads
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// ─── Health Check ──────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'STRIDE API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ─── API Routes ────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/workouts',      workoutRoutes);
app.use('/api/gps',           gpsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/social',        socialRoutes);
app.use('/api/ai',            aiRoutes);
app.use('/api/water',         waterRoutes);

// ─── 404 Handler ───────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ─── Global Error Handler ─────────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// ─── Start Server ─────────────────────────────────────────
async function start() {
  await initDB();
  scheduleCronJobs();
  app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════╗
║   🏃 STRIDE Backend API Running      ║
║   Port: ${PORT}                        ║
║   Env:  ${process.env.NODE_ENV || 'development'}                 ║
╚══════════════════════════════════════╝
    `);
  });
}

start().catch(console.error);

module.exports = app;
