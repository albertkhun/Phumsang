// PM2 process file. Start with:  pm2 start ecosystem.config.js
//
// Keep ONE instance in fork mode. The portal sign-in hand-off codes, the
// Socket.IO rooms and the background jobs all live in process memory, so
// cluster mode (or instances > 1) would break sign-in, drop notifications
// and run every job twice.
module.exports = {
  apps: [
    {
      name: 'phumdhix-api',
      script: 'src/server.js',
      instances: 1,
      exec_mode: 'fork',
      // Restart if memory creeps up on the 1 GB plan (MySQL shares it).
      max_memory_restart: '450M',
      // Give the graceful shutdown (10 s) time to finish before SIGKILL.
      kill_timeout: 12000,
      // Back off instead of giving up when the app crashes repeatedly.
      exp_backoff_restart_delay: 2000,
      time: true,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
