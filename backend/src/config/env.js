require('dotenv').config();

const env = {
  port: process.env.PORT || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',

  mongoUri: process.env.MONGODB_URI,

  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',

  devMode: process.env.DEV_MODE === 'true',
  devOtp: process.env.DEV_OTP || '123456',

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    verifyServiceSid: process.env.TWILIO_VERIFY_SERVICE_SID,
  },

  // PayU payment gateway (replaces Razorpay)
  payu: {
    key: process.env.PAYU_KEY,
    salt: process.env.PAYU_SALT,
    // 'test' → https://test.payu.in/_payment
    // 'production' → https://secure.payu.in/_payment
    env: process.env.PAYU_ENV || 'test',
  },

  // Public backend base URL used to build PayU surl/furl callback URLs.
  // e.g. https://your-backend.vercel.app  (no trailing slash)
  backendUrl: process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5001}`,

  // Public frontend base URL used to redirect the browser after payment.
  // e.g. https://your-frontend.vercel.app  (no trailing slash)
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },

  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};

// Fail fast on the truly critical vars only.
const required = ['mongoUri', 'jwtSecret'];
required.forEach((key) => {
  if (!env[key]) {
    // eslint-disable-next-line no-console
    console.warn(`[config] Warning: ${key} is not set in the environment.`);
  }
});

module.exports = env;
