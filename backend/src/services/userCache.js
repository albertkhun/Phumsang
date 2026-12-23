// Short in-process cache of the signed-in user, so `protect` doesn't read the
// users table on every request. Safe because the API runs as ONE process
// (see ecosystem.config.js). Entries are dropped as soon as a user row is
// saved or destroyed (hooks in models/User.js), so plan grants, approvals
// and deactivations apply on the next request; the TTL only bounds how long
// a change made outside Sequelize (raw SQL) can take to show.
const TTL_MS = 30 * 1000;
const MAX_ENTRIES = 2000;

// id -> { data, at }. Plain values, not model instances: every request builds
// its own instance, so one request changing req.user never leaks into another.
const cache = new Map();

const get = (id) => {
  const hit = cache.get(id);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(id);
    return null;
  }
  return hit.data;
};

const set = (id, data) => {
  cache.delete(id); // re-insert so Map order stays oldest-first
  cache.set(id, { data, at: Date.now() });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
};

const invalidate = (id) => {
  if (id) cache.delete(id);
};

const clear = () => cache.clear();

module.exports = { get, set, invalidate, clear };
