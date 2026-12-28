import axios from 'axios';
import { AUTH_EXPIRED_EVENT } from '../utils/token';

// The one place the API base URL is read. Every request (and the Socket.IO
// connection) derives from it. In production it is the public https URL,
// e.g. https://<this-app>.vercel.app/api (Vercel proxy) or
// https://api.phumsang.in/api (Cloudflare tunnel); vite.config.js enforces it.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

// A stalled connection fails after 20 s instead of spinning forever.
// Photo uploads pass their own, longer timeout.
const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('stayloktak_owner_token');
  // A request may bring its own login, or (skipAuth) go without one.
  if (token && !config.skipAuth && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Short cache for reads many pages share (see apiClient.get below). Any
// write clears it, so a saved change always shows on the next read.
const CACHE_TTL_MS = 60 * 1000;
const CACHED_URLS = new Set(['/owner/homestays', '/owner/subscription']);
const cache = new Map();
const inflight = new Map();
let cacheGeneration = 0;
// Also forgets reads still in flight, so the next read asks the server again.
export const clearApiCache = () => {
  cacheGeneration += 1;
  cache.clear();
  inflight.clear();
};
const isWrite = (config) => !!config && String(config.method || 'get').toLowerCase() !== 'get';

apiClient.interceptors.response.use(
  (response) => {
    if (isWrite(response.config)) clearApiCache();
    return response.data;
  },
  (error) => {
    if (isWrite(error.config)) clearApiCache();
    const message =
      error.response?.data?.message || error.message || 'Something went wrong. Please try again.';
    const errors = error.response?.data?.errors || null;

    // Sign out only if the rejected request carried the current session (not a
    // wrong password, or a request sent before a fresh sign-in).
    const token = localStorage.getItem('stayloktak_owner_token');
    if (error.response?.status === 401 && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
      clearApiCache();
      localStorage.removeItem('stayloktak_owner_token');
      localStorage.removeItem('stayloktak_owner_user');
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject({ message, errors, statusCode: error.response?.status });
  }
);

// Identical GETs already in flight share one request (e.g. several
// components asking for the same list as a page mounts). Requests with an
// AbortSignal are left alone, since one caller could cancel the others.
// The shared lists in CACHED_URLS are also reused for a minute, so moving
// between pages doesn't wait on the server for the same data again.
const plainGet = apiClient.get.bind(apiClient);
apiClient.get = (url, config = {}) => {
  if (config.signal) return plainGet(url, config);
  const key = `${url}?${JSON.stringify(config.params || {})}`;
  const cacheable = CACHED_URLS.has(url) && !config.params;
  if (cacheable) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return Promise.resolve(hit.data);
  }
  if (!inflight.has(key)) {
    // A write that finishes while this read is on its way makes the answer
    // possibly stale: only keep it if the cache was not cleared meanwhile.
    const generation = cacheGeneration;
    const request = plainGet(url, config)
      .then((data) => {
        if (cacheable && generation === cacheGeneration) cache.set(key, { data, at: Date.now() });
        return data;
      })
      .finally(() => {
        if (inflight.get(key) === request) inflight.delete(key);
      });
    inflight.set(key, request);
  }
  return inflight.get(key);
};

export default apiClient;
