// Rejects if `promise` hasn't settled within `ms`, so a slow third-party
// service (email, Google, push) can't hold a request open indefinitely.
const withTimeout = (promise, ms, label = 'Request') => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms.`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

module.exports = { withTimeout };
