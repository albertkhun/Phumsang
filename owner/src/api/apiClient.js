import axios from 'axios';

// The one place the API base URL is read. Every request (and the Socket.IO
// connection) derives from it. In production it is the public https URL,
// e.g. https://<this-app>.vercel.app/api (Vercel proxy) or
// https://api.phumsang.in/api (Cloudflare tunnel); vite.config.js enforces it.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const apiClient = axios.create({
  baseURL: API_URL,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('stayloktak_owner_token');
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

    if (error.response?.status === 401) {
      localStorage.removeItem('stayloktak_owner_token');
      localStorage.removeItem('stayloktak_owner_user');
    }

    return Promise.reject({ message, errors, statusCode: error.response?.status });
  }
);

export default apiClient;
