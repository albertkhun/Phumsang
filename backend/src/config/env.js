require('dotenv').config();

const env = {
  port: process.env.PORT || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',

  // MySQL. Either set DATABASE_URL (mysql://user:pass@host:3306/dbname)
  // or the individual DB_* variables.
  db: {
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    name: process.env.DB_NAME || 'phumdhix',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    // Most hosted MySQL providers require TLS.
    ssl: process.env.DB_SSL === 'true',
    // Create any missing tables/indexes on boot (never drops or alters columns).
    sync: process.env.DB_SYNC !== 'false',
    logging: process.env.DB_LOGGING === 'true',
  },

  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',

  // OAuth 2.0 Web client ID from Google Cloud Console (ends in
  // .apps.googleusercontent.com). Used to verify the ID tokens produced by
  // "Sign in with Google" on all three frontends. It is sent to browsers via
  // /api/config, so anything that is not a client ID (e.g. a GOCSPX- client
  // secret pasted by mistake) is rejected here and never exposed.
  googleClientId: (() => {
    const id = (process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!id) return undefined;
    if (!id.endsWith('.apps.googleusercontent.com')) {
      // eslint-disable-next-line no-console
      console.warn(
        '[config] GOOGLE_CLIENT_ID is not a Google OAuth client ID (expected "…apps.googleusercontent.com"'
          + `${id.startsWith('GOCSPX-') ? '; it looks like the client SECRET' : ''}). Google sign-in is disabled.`
      );
      return undefined;
    }
    return id;
  })(),

  // Transactional email (owner account-creation links) via Resend.
  // Needs a domain verified in Resend; without a key, emails are only logged.
  resendApiKey: process.env.RESEND_API_KEY,
  mailFrom: process.env.MAIL_FROM || 'PhumdhiX <onboarding@resend.dev>',

  // Public URLs of the portals, used in invite links and messages.
  ownerPortalUrl: process.env.OWNER_PORTAL_URL || 'http://localhost:3000',
  adminPortalUrl: process.env.ADMIN_PORTAL_URL || 'http://localhost:8080',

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
  // G_MAP=on → Google Maps (needs GOOGLE_MAPS_API_KEY); anything else → Leaflet satellite.
  googleMapsEnabled: /^(on|true|1|yes)$/i.test(String(process.env.G_MAP || '').trim()),

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },

  // Number of proxies in front of the API (e.g. 1 behind Render/Nginx), so
  // rate limits see the real client IP. Unset = no proxy.
  trustProxy: process.env.TRUST_PROXY ? (Number.isNaN(Number(process.env.TRUST_PROXY)) ? process.env.TRUST_PROXY === 'true' : Number(process.env.TRUST_PROXY)) : false,

  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};

// Warn early on the vars the app cannot really work without.
const required = {
  jwtSecret: env.jwtSecret,
  googleClientId: env.googleClientId,
  'db (DATABASE_URL or DB_NAME)': env.db.url || process.env.DB_NAME,
};
Object.entries(required).forEach(([key, value]) => {
  if (!value) {
    // eslint-disable-next-line no-console
    console.warn(`[config] Warning: ${key} is not set in the environment.`);
  }
});

module.exports = env;
