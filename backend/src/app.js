const express = require('express');
const cors = require('cors');
const { pool } = require('./config/db');
const equipmentRoutes = require('./routes/equipmentRoutes');
const loanRoutes = require('./routes/loanRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: corsOrigin }));
app.use(express.json());

// Health check endpoint
app.get('/api/health', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (err) {
    next(err);
  }
});

// Core API routes
app.use('/api/equipment', equipmentRoutes);
app.use('/api/loans', loanRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
