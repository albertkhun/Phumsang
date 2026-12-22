const { Resend } = require('resend');
const { withTimeout } = require('../utils/withTimeout');
const env = require('../config/env');

// Transactional email through Resend (free plan: 3,000/month, 100/day).
// The sending domain in MAIL_FROM must be verified in Resend. Without
// RESEND_API_KEY nothing is sent; the email is logged so development works.

let client = null;
const getClient = () => {
  if (!client) client = new Resend(env.resendApiKey);
  return client;
};

const isConfigured = () => !!env.resendApiKey;

/**
 * Sends one email. Never throws: returns
 *   { status: 'sent', id } | { status: 'failed', error } | { status: 'not_configured' }
 */
const sendEmail = async ({ to, subject, html, text }) => {
  if (!to) return { status: 'failed', error: 'No recipient email address.' };

  if (!isConfigured()) {
    // eslint-disable-next-line no-console
    console.log(`[mail] RESEND_API_KEY not set — not sending "${subject}" to ${to}`);
    return { status: 'not_configured' };
  }

  try {
    const { data, error } = await withTimeout(
      getClient().emails.send({ from: env.mailFrom, to, subject, html, text }),
      10000,
      'Email'
    );
    if (error) throw new Error(error.message || 'Resend rejected the email.');
    return { status: 'sent', id: data && data.id };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[mail] Failed to send "${subject}" to ${to}: ${err.message}`);
    return { status: 'failed', error: err.message };
  }
};

module.exports = { sendEmail, isConfigured };
