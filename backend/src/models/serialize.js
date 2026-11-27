// Helpers that keep API responses in the same JSON shape the frontends were
// built against under MongoDB/Mongoose (`_id`, refs that are either an id or
// a populated object), so the MySQL switch is invisible to them.

const plain = (value) => (value && typeof value.toJSON === 'function' ? value.toJSON() : value);

// Removes keys whose value is undefined (attributes not selected in a query).
const compact = (obj) => {
  Object.keys(obj).forEach((key) => obj[key] === undefined && delete obj[key]);
  return obj;
};

// A belongsTo association behaves like a Mongoose ref: the full record when
// it was included in the query (populated), otherwise just its id.
const ref = (loaded, id) => (loaded ? plain(loaded) : id);

module.exports = { plain, compact, ref };
