import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // A production build must talk to the live API. Vite bakes VITE_* values
  // into the bundle, so a missing or localhost VITE_API_URL would ship a site
  // that calls the visitor's own computer. Fail the build instead.
  if (mode === 'production') {
    const { VITE_API_URL: apiUrl = '' } = loadEnv(mode, process.cwd(), 'VITE_');
    if (!/^https:\/\//.test(apiUrl) || /localhost|127\.0\.0\.1/.test(apiUrl)) {
      throw new Error(
        `VITE_API_URL must be the public https API URL for a production build (got "${apiUrl}"). `
          + 'Set it in .env.production or in the Vercel project settings.'
      );
    }
    // A bare IP has no TLS certificate, so https://<ip>:<port> fails in every
    // browser. Point at the Vercel proxy (or the tunnel hostname) instead.
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(new URL(apiUrl).hostname)) {
      throw new Error(
        `VITE_API_URL must not be an IP address (got "${apiUrl}"). Use https://<this-app>.vercel.app/api; `
          + "vercel.json forwards /api to the HostStack backend."
      );
    }
    // The axios client uses this as its base, so it must include the /api
    // prefix (https://host/api, not https://host).
    if (!/\/api\/?$/.test(new URL(apiUrl).pathname)) {
      throw new Error(
        `VITE_API_URL must end in /api (got "${apiUrl}"), e.g. https://<this-app>.vercel.app/api.`
      );
    }
  }

  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          // Libraries change less often than app code: separate chunks stay
          // cached in the browser across deploys.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|@remix-run|scheduler)[\\/]/.test(id)) return 'react';
            if (/[\\/]node_modules[\\/](axios|socket\.io-client|engine\.io-client|socket\.io-parser|engine\.io-parser|@socket\.io)[\\/]/.test(id)) return 'net';
            if (/[\\/]node_modules[\\/](@base-ui|@floating-ui|tabbable|use-sync-external-store|reselect)[\\/]/.test(id)) return 'ui';
            return undefined;
          },
        },
      },
    },
    server: { port: 8080 },
  };
});
