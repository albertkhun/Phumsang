const env = require('./env');

/**
 * Returns the correct PayU payment endpoint URL based on the configured environment.
 * Test:       https://test.payu.in/_payment
 * Production: https://secure.payu.in/_payment
 */
const getPayUEndpoint = () => {
  return env.payu.env === 'production'
    ? 'https://secure.payu.in/_payment'
    : 'https://test.payu.in/_payment';
};

/**
 * Returns the correct PayU Verify Payment API endpoint.
 * Test:       https://test.payu.in/merchant/postservice.php?form=2
 * Production: https://info.payu.in/merchant/postservice.php?form=2
 */
const getPayUVerifyEndpoint = () => {
  return env.payu.env === 'production'
    ? 'https://info.payu.in/merchant/postservice.php?form=2'
    : 'https://test.payu.in/merchant/postservice.php?form=2';
};

/**
 * Validates that PayU keys are configured.
 * Throws a clear error if called without credentials, so misconfiguration
 * is caught at payment-route time rather than silently failing.
 */
const assertPayUConfigured = () => {
  if (!env.payu.key || !env.payu.salt) {
    const err = new Error(
      'PayU credentials are not configured. Set PAYU_KEY and PAYU_SALT in .env.'
    );
    err.statusCode = 500;
    throw err;
  }
};

module.exports = { getPayUEndpoint, getPayUVerifyEndpoint, assertPayUConfigured };
