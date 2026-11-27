const crypto = require('crypto');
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

const isPayUConfigured = () => !!(env.payu.key && env.payu.salt);

/**
 * Validates that PayU keys are configured.
 * Throws a clear error if called without credentials, so misconfiguration
 * is caught at payment-route time rather than silently failing.
 */
const assertPayUConfigured = () => {
  if (!isPayUConfigured()) {
    const err = new Error(
      'PayU credentials are not configured. Set PAYU_KEY and PAYU_SALT in .env.'
    );
    err.statusCode = 500;
    throw err;
  }
};

const sha512 = (s) => crypto.createHash('sha512').update(s).digest('hex');

/**
 * SHA-512 hash for the payment request.
 * sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
 */
const requestHash = ({ txnid, amount, productinfo, firstname, email, udf1 = '', udf2 = '', udf3 = '', udf4 = '', udf5 = '' }) =>
  sha512(
    [env.payu.key, txnid, amount, productinfo, firstname, email, udf1, udf2, udf3, udf4, udf5, '', '', '', '', '', env.payu.salt].join('|')
  );

/**
 * Checks the reverse hash PayU sends with a callback or webhook.
 * sha512([additionalCharges|]SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key)
 * additionalCharges is only part of the hash when PayU sends it (e.g. a
 * convenience fee is enabled on the merchant account).
 */
const isValidResponseHash = (body = {}) => {
  if (!isPayUConfigured() || !body.hash) return false;
  const fields = [
    env.payu.salt,
    body.status || '',
    '', '', '', '', '',
    body.udf5 || '',
    body.udf4 || '',
    body.udf3 || '',
    body.udf2 || '',
    body.udf1 || '',
    body.email || '',
    body.firstname || '',
    body.productinfo || '',
    body.amount || '',
    body.txnid || '',
    env.payu.key,
  ];
  if (body.additionalCharges) fields.unshift(body.additionalCharges);

  const expected = Buffer.from(sha512(fields.join('|')), 'utf8');
  const received = Buffer.from(String(body.hash).toLowerCase(), 'utf8');
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};

/**
 * Asks PayU directly for the state of one or more transactions
 * (Verify Payment API). Used to catch payments whose browser redirect never
 * reached us (tab closed, network lost).
 *
 * Returns a map txnid → { status, amount, mihpayid, mode, unmappedStatus }
 * where status is PayU's: 'success' | 'failure' | 'pending' | 'Not Found' | …
 * Throws on network/API errors so callers never treat "couldn't ask" as "failed".
 */
const verifyTransactions = async (txnids) => {
  assertPayUConfigured();
  if (!txnids.length) return {};
  const command = 'verify_payment';
  const var1 = txnids.join('|');
  const form = new URLSearchParams({
    key: env.payu.key,
    command,
    var1,
    hash: sha512([env.payu.key, command, var1, env.payu.salt].join('|')),
  });

  const res = await fetch(getPayUVerifyEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`PayU verify_payment HTTP ${res.status}`);
  const data = await res.json();
  if (Number(data.status) !== 1 && !data.transaction_details) {
    throw new Error(`PayU verify_payment error: ${data.msg || 'unknown response'}`);
  }

  const out = {};
  for (const [txnid, t] of Object.entries(data.transaction_details || {})) {
    out[txnid] = {
      status: t.status,
      amount: t.transaction_amount || t.amt,
      mihpayid: t.mihpayid,
      mode: t.mode,
      unmappedStatus: t.unmappedstatus,
    };
  }
  return out;
};

module.exports = {
  getPayUEndpoint,
  getPayUVerifyEndpoint,
  isPayUConfigured,
  assertPayUConfigured,
  requestHash,
  isValidResponseHash,
  verifyTransactions,
};
