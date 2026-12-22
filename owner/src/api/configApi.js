import apiClient from './apiClient';

// Public settings from the backend (e.g. the Google Sign-In client ID).
// Maps, sign-in and pages all ask for it, so one response is reused for a
// minute (the server sends the same max-age).
const TTL_MS = 60 * 1000;
let cached = null;
let cachedAt = 0;

export const getPublicConfig = () => {
  if (!cached || Date.now() - cachedAt > TTL_MS) {
    cachedAt = Date.now();
    cached = apiClient.get('/config').catch((err) => {
      cached = null;
      throw err;
    });
  }
  return cached;
};
