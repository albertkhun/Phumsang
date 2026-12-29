// Preloaded into the API under test (node -r): the reconciliation jobs would
// otherwise ask PayU about seeded bookings.
global.fetch = async (url) => {
  throw new Error(`Network is off in load tests: ${new URL(url).host}`);
};
