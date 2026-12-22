// Optional Cloudflare Tunnel, run next to the API.
//
// HostStack's Pterodactyl container exposes one plain-HTTP port and has no
// TLS in front of it. A Cloudflare Tunnel gives the API a public HTTPS
// hostname (e.g. https://api.phumsang.in) with end-to-end encryption and
// WebSockets, without opening any extra port: cloudflared dials out to
// Cloudflare and forwards requests to http://localhost:<SERVER_PORT>.
//
// Off unless CLOUDFLARE_TUNNEL_TOKEN is set. The tunnel itself (hostname →
// http://localhost:<port>) is configured in the Cloudflare Zero Trust
// dashboard; this module only keeps the cloudflared connector running.
//
// The binary is downloaded once from Cloudflare's official GitHub releases
// into ./.cloudflared/ (git-ignored, so the panel's "git pull" keeps it).

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const env = require('../config/env');

/* eslint-disable no-console */

const BIN_DIR = path.resolve(process.cwd(), '.cloudflared');
const BIN = path.join(BIN_DIR, 'cloudflared');
const ARCH = { x64: 'amd64', arm64: 'arm64' }[process.arch];
const RELEASE_URL = `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}`;

let child = null;
let stopped = false;
let restartTimer = null;
let restartDelay = 2000;

const log = (msg) => console.log(`[tunnel] ${msg}`);

const ensureBinary = async () => {
  if (fs.existsSync(BIN)) return;
  if (process.platform !== 'linux' || !ARCH) {
    throw new Error(`no cloudflared download for ${process.platform}/${process.arch}; install it at ${BIN}`);
  }
  log(`Downloading cloudflared (${ARCH}) from ${RELEASE_URL}`);
  fs.mkdirSync(BIN_DIR, { recursive: true });
  const res = await fetch(RELEASE_URL, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`download failed: HTTP ${res.status}`);
  const tmp = `${BIN}.part`;
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(tmp, { mode: 0o755 }));
  fs.renameSync(tmp, BIN);
  log('cloudflared downloaded.');
};

const pipeLines = (stream) => {
  let buf = '';
  stream.on('data', (chunk) => {
    buf += chunk;
    const lines = buf.split('\n');
    buf = lines.pop();
    lines.filter(Boolean).forEach((line) => log(line));
  });
};

const run = () => {
  if (stopped) return;
  // The token goes in the environment, not argv, so it never appears in
  // logs or the process list.
  child = spawn(BIN, ['tunnel', '--no-autoupdate', 'run'], {
    env: { ...process.env, TUNNEL_TOKEN: env.cloudflareTunnelToken },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const startedAt = Date.now();
  pipeLines(child.stdout);
  pipeLines(child.stderr);
  child.on('error', (err) => log(`could not start cloudflared: ${err.message}`));
  child.on('exit', (code, signal) => {
    child = null;
    if (stopped) return;
    // Reset the backoff after a run that stayed up for a while.
    if (Date.now() - startedAt > 60000) restartDelay = 2000;
    log(`cloudflared exited (${signal || code}); restarting in ${restartDelay / 1000}s`);
    restartTimer = setTimeout(run, restartDelay);
    restartDelay = Math.min(restartDelay * 2, 60000);
  });
};

// Never throws: a tunnel problem is logged and must not take the API down.
const start = async () => {
  if (!env.cloudflareTunnelToken) return;
  try {
    await ensureBinary();
    log('Starting Cloudflare Tunnel connector…');
    run();
  } catch (err) {
    log(`not started: ${err.message}`);
  }
};

const stop = () => {
  stopped = true;
  clearTimeout(restartTimer);
  if (child) child.kill('SIGTERM');
};

module.exports = { start, stop };
