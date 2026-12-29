const app = require('./app');
const env = require('./config/env');
const { connectDB, sequelize } = require('./config/db');
const completeEndedBookings = require('./services/bookingLifecycleJob');
const { reconcilePendingPayments } = require('./services/paymentService');
const subscriptions = require('./services/subscriptionService');
const { fillMissingSlugs } = require('./services/homestaySlugService');
const realtime = require('./services/realtime');
const tunnel = require('./services/cloudflareTunnel');

/* eslint-disable no-console */

let server = null;
const timers = [];
let shuttingDown = false;

// Stops accepting requests, closes sockets and the DB pool, then exits.
// Forces the exit after 10 s so a stuck connection can never hang the process
// (PM2 only restarts a process that has actually exited).
const shutdown = (reason, code = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] Shutting down (${reason})…`);
  timers.forEach(clearInterval);
  tunnel.stop();
  setTimeout(() => {
    console.error('[server] Forced exit after 10s.');
    process.exit(code || 1);
  }, 10000).unref();

  (async () => {
    try {
      await realtime.close();
      if (server) {
        await new Promise((resolve) => server.close(() => resolve()));
      }
      await sequelize.close();
    } catch (err) {
      console.error('[server] Error during shutdown:', err);
    } finally {
      process.exit(code);
    }
  })();
};

// A failed background run is logged and retried on the next tick; it must
// never become an unhandled rejection.
const safeRun = (name, fn) => async () => {
  try {
    await fn();
  } catch (err) {
    console.error(`[job:${name}] failed:`, err);
  }
};

const every = (ms, name, fn) => {
  const run = safeRun(name, fn);
  run();
  timers.push(setInterval(run, ms));
};

process.on('unhandledRejection', (err) => {
  // Log and keep serving: one stray promise should not take the API down.
  console.error('[server] Unhandled rejection:', err);
});
process.on('uncaughtException', (err) => {
  // State may be corrupt after a thrown exception: exit and let PM2 restart.
  console.error('[server] Uncaught exception:', err);
  shutdown('uncaughtException', 1);
});
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const start = async () => {
  await connectDB();

  server = app.listen(env.port, () => {
    console.log(`[server] Phumsang backend running on port ${env.port} (${env.nodeEnv})`);
  });
  // Keep idle connections longer than the proxies in front do (Vercel,
  // Cloudflare and Nginx reuse them for 60 s or more). With Node's default of
  // 5 s a proxy can send a request on a connection that is just being closed,
  // which guests see as a random 502.
  server.keepAliveTimeout = 95 * 1000;
  server.headersTimeout = 100 * 1000;

  // Real-time channel (Socket.IO) for notifications.
  realtime.init(server);

  // Optional Cloudflare Tunnel (only when CLOUDFLARE_TUNNEL_TOKEN is set).
  tunnel.start();

  // Web addresses for homestays from before they had one.
  await safeRun('homestay-slugs', fillMissingSlugs)();

  // Sweep confirmed bookings into 'completed' once their dates have passed.
  every(HOUR, 'complete-ended-bookings', completeEndedBookings);

  // Ask PayU about unconfirmed online payments (closed tab, lost redirect)
  // and expire abandoned checkouts.
  every(10 * MINUTE, 'reconcile-payments', reconcilePendingPayments);

  // Owner Pro plans: one-off data upgrades, then the same PayU check for
  // unconfirmed plan payments and the expiry/reminder sweep (each reminder is
  // sent once).
  await safeRun('subscription-migrations', subscriptions.runStartupMigrations)();
  every(10 * MINUTE, 'reconcile-subscriptions', subscriptions.reconcilePendingSubscriptions);
  every(HOUR, 'subscription-expiry', subscriptions.runExpiry);
};

start().catch((err) => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
