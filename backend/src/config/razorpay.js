const Razorpay = require('razorpay');
const env = require('./env');

let instance = null;

// Lazily constructed so the server can boot in local/dev even before
// Razorpay keys are added to .env - it only throws when a payment route is
// actually hit without keys configured, not on startup.
const getRazorpay = () => {
  if (!instance) {
    if (!env.razorpay.keyId || !env.razorpay.keySecret) {
      const err = new Error(
        'Razorpay keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.'
      );
      err.statusCode = 500;
      throw err;
    }
    instance = new Razorpay({
      key_id: env.razorpay.keyId,
      key_secret: env.razorpay.keySecret,
    });
  }
  return instance;
};

module.exports = { getRazorpay };
