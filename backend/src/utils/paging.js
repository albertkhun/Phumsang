// Paging for list screens: ?limit=&offset=. A caller that sends no limit gets
// the newest `fallback` rows, or everything when there is no fallback (only
// for lists that stay short).
const pageOf = (query, fallback) => {
  const limit = parseInt(query.limit, 10);
  if (!Number.isFinite(limit) || limit < 1) return fallback ? { limit: fallback, offset: 0 } : {};
  return { limit: Math.min(limit, 200), offset: Math.max(0, parseInt(query.offset, 10) || 0) };
};

module.exports = { pageOf };
