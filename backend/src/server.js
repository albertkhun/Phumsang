const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');
const completeEndedBookings = require('./services/bookingLifecycleJob');
const realtime = require('./services/realtime');

const start = async () => {
  await connectDB();

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] StayLoktak backend running on port ${env.port} (${env.nodeEnv})`);
    if (env.devMode) {
      // eslint-disable-next-line no-console
      console.log(`[server] DEV_MODE is ON - OTP "${env.devOtp}" works for any phone number.`);
    }
  });

  // Real-time channel (Socket.IO) for notifications.
  realtime.init(server);

  // Sweep confirmed bookings into 'completed' once their dates have passed.
  // Runs once on boot, then every hour.
  completeEndedBookings();
  const HOUR = 60 * 60 * 1000;
  setInterval(completeEndedBookings, HOUR);

  process.on('unhandledRejection', (err) => {
    // eslint-disable-next-line no-console
    console.error('[server] Unhandled rejection:', err);
    server.close(() => process.exit(1));
  });
};

start();