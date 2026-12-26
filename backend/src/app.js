const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const env = require('./config/env');
const version = require('./utils/version');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const homestayRoutes = require('./routes/homestayRoutes');
const ownerRoutes = require('./routes/ownerRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const partnerApplicationRoutes = require('./routes/partnerApplicationRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const adminRoutes = require('./routes/adminRoutes');
const configRoutes = require('./routes/configRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const publicRoutes = require('./routes/publicRoutes');
const { protect } = require('./middleware/authMiddleware');

const app = express();

// Behind a proxy, use the real client IP (rate limits, logs).
if (env.trustProxy) app.set('trust proxy', env.trustProxy);

app.use(helmet());
// Gzip JSON responses; list endpoints shrink to a fraction of their size.
app.use(compression());
app.use(
  cors({
    origin: env.corsOrigin,
    credentials: true,
  })
);

// Must parse both JSON and URL-encoded bodies.
// PayU POSTs callbacks as application/x-www-form-urlencoded.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  // `combined` plus response time, so slow endpoints show up in the logs.
  app.use(morgan(env.nodeEnv === 'production' ? ':remote-addr ":method :url HTTP/:http-version" :status :res[content-length] - :response-time ms ":user-agent"' : 'dev'));
}

// /api/health is the same check reachable through the Vercel /api proxy.
// commit and startedAt show whether a deploy has taken effect.
app.get(['/health', '/api/health'], (req, res) =>
  res.json({ status: 'ok', service: 'phumsang-backend', commit: version.commit, startedAt: version.startedAt })
);

// ── Public routes ────────────────────────────────────────────────────────────
app.use('/api/config', configRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/homestays', homestayRoutes);
app.use('/api', publicRoutes); // /api/banners, /api/coupons/validate

// ── PayU payment callbacks (public — PayU POSTs to these) ───────────────────
// Must be registered BEFORE any body parsing or auth middleware runs on /api/payment
app.use('/api/payment', paymentRoutes);

// ── Guest (authenticated) routes ─────────────────────────────────────────────
app.use('/api/bookings', bookingRoutes);
app.use('/api/partner-applications', partnerApplicationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.get('/api/auth-check', protect, (req, res) => res.json({ ok: true }));

// ── Owner routes ─────────────────────────────────────────────────────────────
app.use('/api/owner', ownerRoutes);

// ── Notifications (admins: platform events; owners: their homestays) ─────────
app.use('/api/notifications', notificationRoutes);

// ── Admin routes ─────────────────────────────────────────────────────────────
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;