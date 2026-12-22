const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const { withTimeout } = require('../utils/withTimeout');

const client = new OAuth2Client();

/**
 * Verifies a Google Identity Services ID token (the `credential` returned by
 * the "Sign in with Google" button) and returns the Google profile.
 * Throws an error with statusCode 401 when the token is invalid.
 */
const verifyGoogleCredential = async (credential) => {
  if (!env.googleClientId) {
    const err = new Error('Google sign-in is not configured on the server (GOOGLE_CLIENT_ID).');
    err.statusCode = 500;
    throw err;
  }

  let payload;
  try {
    const ticket = await withTimeout(
      client.verifyIdToken({ idToken: credential, audience: env.googleClientId }),
      10000,
      'Google sign-in'
    );
    payload = ticket.getPayload();
  } catch (e) {
    const err = new Error('Google sign-in failed. Please try again.');
    err.statusCode = 401;
    throw err;
  }

  if (!payload || !payload.sub || !payload.email || payload.email_verified !== true) {
    const err = new Error('Your Google account email is not verified.');
    err.statusCode = 401;
    throw err;
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    fullName: payload.name || '',
    avatarUrl: payload.picture || null,
  };
};

module.exports = { verifyGoogleCredential };
