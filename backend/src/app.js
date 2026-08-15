const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const homestayRoutes = require('./routes/homestayRoutes');
const ownerRoutes = require('./routes/ownerRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const partnerApplicationRoutes = require('./routes/partnerApplicationRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const adminRoutes = require('./routes/adminRoutes');
const configRoutes = require('./routes/configRoutes');
const { protect } = require('./middleware/authMiddleware');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigins.length > 0 ? env.corsOrigins : '*',
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'stayloktak-backend' }));

// Public
app.use('/api/config', configRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/homestays', homestayRoutes);

// Guest (authenticated)
app.use('/api/bookings', bookingRoutes);
app.use('/api/partner-applications', partnerApplicationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.get('/api/auth-check', protect, (req, res) => res.json({ ok: true }));

// Owner (authenticated + approved owner, enforced inside ownerRoutes)
app.use('/api/owner', ownerRoutes);

// Admin (authenticated + admin role, enforced inside adminRoutes)
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
