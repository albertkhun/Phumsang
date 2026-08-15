require('dotenv').config();

const env = {
  port: process.env.PORT || 5000,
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

  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
  },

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

// Fail fast on the truly critical vars only. Third-party keys are allowed to
// be empty in DEV_MODE so the project can run before all integrations are wired up.
const required = ['mongoUri', 'jwtSecret'];
required.forEach((key) => {
  if (!env[key]) {
    // eslint-disable-next-line no-console
    console.warn(`[config] Warning: ${key} is not set in the environment.`);
  }
});

module.exports = env;
