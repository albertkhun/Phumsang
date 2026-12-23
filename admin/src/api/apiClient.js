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
  const token = localStorage.getItem('stayloktak_admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message || error.message || 'Something went wrong. Please try again.';
    const errors = error.response?.data?.errors || null;

    // Sign out only if the rejected request carried the current session (not a
    // wrong password, or a request sent before a fresh sign-in).
    const token = localStorage.getItem('stayloktak_admin_token');
    if (error.response?.status === 401 && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
      localStorage.removeItem('stayloktak_admin_token');
      localStorage.removeItem('stayloktak_admin_user');
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject({ message, errors, statusCode: error.response?.status });
  }
);

// Identical GETs already in flight share one request (e.g. several
// components asking for the same list as a page mounts). Requests with an
// AbortSignal are left alone, since one caller could cancel the others.
const inflight = new Map();
const plainGet = apiClient.get.bind(apiClient);
apiClient.get = (url, config = {}) => {
  if (config.signal) return plainGet(url, config);
  const key = `${url}?${JSON.stringify(config.params || {})}`;
  if (!inflight.has(key)) {
    inflight.set(key, plainGet(url, config).finally(() => inflight.delete(key)));
  }
  return inflight.get(key);
};

export default apiClient;
