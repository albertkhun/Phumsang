require('dotenv').config();

const env = {
  // SERVER_PORT is the one port Pterodactyl-based hosts (HostStack) open for
  // the container. It wins over PORT so a PORT line copied from .env.example
  // can't make the API listen on a port the panel never forwards.
  port: process.env.SERVER_PORT || process.env.PORT || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',

  // MySQL. Either set DATABASE_URL (mysql://user:pass@host:3306/dbname)
  // or the individual DB_* variables.
  db: {
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    name: process.env.DB_NAME || 'phumsang',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    // Most hosted MySQL providers require TLS.
    ssl: process.env.DB_SSL === 'true',
    // Create any missing tables/indexes on boot (never drops or alters columns).
    sync: process.env.DB_SYNC !== 'false',
    logging: process.env.DB_LOGGING === 'true',
    // Shared MySQL plans often cap connections per user; keep this small.
    poolMax: Number(process.env.DB_POOL_MAX) || 10,
  },

  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
  // How long an admin's "Manage portal" session in an owner's portal lasts.
  actAsTtl: process.env.ADMIN_ACT_AS_TTL || '12h',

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
  mailFrom: process.env.MAIL_FROM || 'Phumsang <onboarding@resend.dev>',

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
  backendUrl: process.env.BACKEND_URL || `http://localhost:${process.env.SERVER_PORT || process.env.PORT || 5001}`,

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
  // Accepts a hop count ("1"), "true"/"false", or an Express trust value such
  // as "loopback" or a subnet list. Use 1 behind a single proxy: "true" trusts
  // every X-Forwarded-For entry, which lets clients fake their IP.
  trustProxy: (() => {
    const raw = (process.env.TRUST_PROXY || '').trim();
    if (!raw || raw === 'false') return false;
    if (raw === 'true') return true;
    return Number.isNaN(Number(raw)) ? raw : Number(raw);
  })(),

  // Browser origins allowed to call the API (scheme + host, no path). A
  // trailing slash is stripped: "https://x.vercel.app/" would never match the
  // Origin header a browser sends.
  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),

  // Cloudflare Tunnel token (Zero Trust → Networks → Tunnels). When set, the
  // API starts cloudflared next to itself so the tunnel's public hostname
  // (e.g. https://api.phumsang.in) reaches this process. Unset = no tunnel.
  cloudflareTunnelToken: (process.env.CLOUDFLARE_TUNNEL_TOKEN || '').trim() || undefined,

  // Web Push (VAPID) for browser/phone alerts. Free, no third-party account:
  // generate a pair once with `npx web-push generate-vapid-keys`. Without the
  // keys, push is off and notifications stay in-app only. The subject must be
  // an https: URL or a mailto: address; it is sent to the browser push
  // services so they can contact the sender if something goes wrong.
  push: (() => {
    const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
    const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const adminUrl = process.env.ADMIN_PORTAL_URL || '';
    const subject = (process.env.VAPID_SUBJECT || '').trim()
      || (/^https:\/\//.test(adminUrl) ? adminUrl : 'mailto:support.phumsang@gmail.com');
    return { publicKey, privateKey, subject, enabled: !!(publicKey && privateKey) };
  })(),
};

// The value handed to cors() and Socket.IO. Production never allows every
// origin: it only runs with CORS_ORIGINS set (checked below). The "*"
// fallback is for local development with no CORS_ORIGINS.
env.corsOrigin = env.corsOrigins.length > 0 || env.nodeEnv === 'production' ? env.corsOrigins : '*';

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

// In production, refuse to start on settings that would silently break
// payments, sign-in or redirects (missing values, localhost URLs, the sample
// JWT secret). Every problem is listed at once so they can be fixed together.
if (env.nodeEnv === 'production') {
  const problems = [];
  const isLocal = (url) => /localhost|127\.0\.0\.1|ngrok/i.test(url || '');
  const publicUrls = {
    BACKEND_URL: process.env.BACKEND_URL,
    FRONTEND_URL: process.env.FRONTEND_URL,
    OWNER_PORTAL_URL: process.env.OWNER_PORTAL_URL,
  };
  Object.entries(publicUrls).forEach(([key, value]) => {
    if (!value) problems.push(`${key} is not set`);
    else if (isLocal(value)) problems.push(`${key} points to a local/dev address (${value})`);
    else if (!/^https:\/\//.test(value)) problems.push(`${key} must start with https://`);
    else if (value.endsWith('/')) problems.push(`${key} must not end with a slash`);
  });
  if (env.corsOrigins.length === 0) problems.push('CORS_ORIGINS is not set');
  else if (env.corsOrigins.some(isLocal)) problems.push('CORS_ORIGINS contains a local/dev address');
  else if (env.corsOrigins.some((o) => !/^https:\/\/[^/]+$/.test(o))) {
    problems.push('CORS_ORIGINS entries must be https:// origins with no path (e.g. https://phumsang.vercel.app)');
  }

  const secret = env.jwtSecret || '';
  if (!secret) problems.push('JWT_SECRET is not set');
  else if (secret === 'replace_with_a_long_random_secret') problems.push('JWT_SECRET is still the sample value');
  else if (secret.length < 32) problems.push('JWT_SECRET must be at least 32 characters');

  if (!env.payu.key || !env.payu.salt) problems.push('PAYU_KEY and PAYU_SALT must be set');
  if (!['test', 'production'].includes(env.payu.env)) {
    problems.push(`PAYU_ENV must be "test" or "production" (got "${env.payu.env}")`);
  }
  if (!env.cloudinary.cloudName || !env.cloudinary.apiKey || !env.cloudinary.apiSecret) {
    problems.push('CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must be set');
  }

  if (problems.length > 0) {
    // eslint-disable-next-line no-console
    console.error(`[config] Refusing to start in production:\n  - ${problems.join('\n  - ')}`);
    process.exit(1);
  }
  if (env.payu.env === 'test') {
    // eslint-disable-next-line no-console
    console.warn('[config] PAYU_ENV=test: payments go to the PayU test gateway.');
  }
}

module.exports = env;
