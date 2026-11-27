const crypto = require('crypto');

// One-time codes that carry a signed-in owner/admin from the guest site to
// their own portal (different origin, so localStorage can't be shared).
// The code lives 60 seconds, works once, and only its hash is kept.
// In-memory: fine for a single backend process; codes don't survive a restart.

const TTL_MS = 60 * 1000;
const codes = new Map(); // hash -> { userId, portal, expiresAt }

const hash = (code) => crypto.createHash('sha256').update(String(code)).digest('hex');

const sweep = () => {
  const now = Date.now();
  for (const [key, entry] of codes) if (entry.expiresAt <= now) codes.delete(key);
};

const createHandoffCode = (userId, portal) => {
  sweep();
  const code = crypto.randomBytes(32).toString('base64url');
  codes.set(hash(code), { userId, portal, expiresAt: Date.now() + TTL_MS });
  return code;
};

// Returns { userId, portal } and burns the code, or null if unknown/expired.
const consumeHandoffCode = (code) => {
  const key = hash(code);
  const entry = codes.get(key);
  codes.delete(key);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return { userId: entry.userId, portal: entry.portal };
};

module.exports = { createHandoffCode, consumeHandoffCode };
