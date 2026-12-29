// Isolated settings for tests. Require this before anything from src/.
//
// Tests drop and recreate their database, so they only ever run against a
// MySQL on this machine and a database whose name ends in _test. backend/.env
// (which points at the live database) is never read: dotenv looks in the
// working directory, so tests move out of backend/ first.
//
//   TEST_DB_HOST (127.0.0.1)  TEST_DB_PORT (3307)
//   TEST_DB_USER (root)       TEST_DB_PASSWORD (empty)
const os = require('os');

const useTestEnv = (dbName, overrides = {}) => {
  process.chdir(os.tmpdir());

  const host = process.env.TEST_DB_HOST || '127.0.0.1';
  if (!['127.0.0.1', 'localhost'].includes(host)) {
    throw new Error(`Refusing to run tests against a database on "${host}": only a local MySQL is allowed.`);
  }
  if (!/^[a-z0-9_]+_test$/.test(dbName)) {
    throw new Error(`Refusing to run tests on "${dbName}": the name must end in _test.`);
  }

  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: '',
    DB_HOST: host,
    DB_PORT: process.env.TEST_DB_PORT || '3307',
    DB_NAME: dbName,
    DB_USER: process.env.TEST_DB_USER || 'root',
    DB_PASSWORD: process.env.TEST_DB_PASSWORD || '',
    DB_SSL: 'false',
    DB_SYNC: 'true',
    JWT_SECRET: 'test-secret-test-secret-test-secret-1234',
    PAYU_KEY: 'testkey',
    PAYU_SALT: 'testsalt',
    PAYU_ENV: 'test',
    BACKEND_URL: 'http://127.0.0.1',
    FRONTEND_URL: 'http://guest.test',
    OWNER_PORTAL_URL: 'http://owner.test',
    ADMIN_PORTAL_URL: 'http://admin.test',
    // Nothing may leave this machine: no mail, push, uploads or tunnel.
    RESEND_API_KEY: '',
    VAPID_PUBLIC_KEY: '',
    VAPID_PRIVATE_KEY: '',
    CLOUDINARY_CLOUD_NAME: '',
    CLOUDINARY_API_KEY: '',
    CLOUDINARY_API_SECRET: '',
    CLOUDFLARE_TUNNEL_TOKEN: '',
    GOOGLE_CLIENT_ID: '',
    ...overrides,
  });
};

module.exports = { useTestEnv };
