// Load test against a locally started API on the seeded database.
//   node test/load/seed.js
//   node test/load/run.js [--users 100,250,500,1000] [--seconds 30] [--src <backend folder>]
//
// Each simulated person does something, waits 1-3 s, and goes on, like someone
// using the site: 60% guests browsing, 30% owners in their portal, 10% guests
// going through checkout and paying (signed results, no PayU involved).
// --endpoints times single requests instead; --max removes the waiting.
const { useTestEnv } = require('../helpers/env');

useTestEnv('phumsang_load_test');
const { spawn, execFileSync } = require('child_process');
const crypto = require('crypto');
const http = require('http');
const path = require('path');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
};
const has = (name) => process.argv.includes(`--${name}`);
const LEVELS = String(arg('users', '100,250,500,1000')).split(',').map(Number);
const SECONDS = Number(arg('seconds', 30));
const SRC = path.resolve(arg('src', path.join(__dirname, '..', '..')));
const PORT = 5099;

const serverEnv = {
  ...process.env,
  NODE_ENV: 'production', PORT: String(PORT), SERVER_PORT: String(PORT), TRUST_PROXY: '1',
  BACKEND_URL: 'https://api.load.test', FRONTEND_URL: 'https://www.load.test', OWNER_PORTAL_URL: 'https://owner.load.test',
  ADMIN_PORTAL_URL: 'https://admin.load.test', CORS_ORIGINS: 'https://www.load.test',
  CLOUDINARY_CLOUD_NAME: 'x', CLOUDINARY_API_KEY: 'x', CLOUDINARY_API_SECRET: 'x',
};

const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : 0);

let samples = [];
const call = (label, method, url, { token, json, form, ip } = {}) =>
  new Promise((resolve) => {
    const body = json ? JSON.stringify(json) : form ? new URLSearchParams(form).toString() : null;
    const started = process.hrtime.bigint();
    const done = (status, text = '') => {
      samples.push({ label, ms: Number(process.hrtime.bigint() - started) / 1e6, status, bytes: text.length });
      let data = null;
      try {
        data = JSON.parse(text).data;
      } catch {
        /* not JSON */
      }
      resolve({ status, data, bytes: text.length });
    };
    const req = http.request(
      {
        agent, host: '127.0.0.1', port: PORT, method, path: url, timeout: 30000,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { 'Content-Type': json ? 'application/json' : 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) } : {}),
          'X-Forwarded-For': ip || '10.0.0.1',
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => done(res.statusCode, Buffer.concat(chunks).toString()));
        res.on('error', () => done(0));
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => done(0));
    req.end(body);
  });

const signed = (p) => {
  const b = { key: 'testkey', status: 'success', mihpayid: 'L1', mode: 'UPI', udf1: '', udf2: '', udf3: '', udf4: '', udf5: '', ...p };
  b.hash = crypto.createHash('sha512').update(['testsalt', b.status, '', '', '', '', '', b.udf5, b.udf4, b.udf3, b.udf2, b.udf1, b.email, b.firstname, b.productinfo, b.amount, b.txnid, b.key].join('|')).digest('hex');
  return b;
};

(async () => {
  const db = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  const rows = async (sql) => (await db.query(sql))[0];
  const status = async (name) => Number((await rows(`SHOW GLOBAL STATUS LIKE '${name}'`))[0].Value);
  await db.query('SET GLOBAL long_query_time = 0.2');

  const homestays = await rows("SELECT id, slug, owner_id AS ownerId FROM homestays WHERE status = 'active' AND paused_for_plan = 0");
  const token = (id, role) => jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const owners = homestays.slice(0, 1000).map((h) => ({ token: token(h.ownerId, 'owner'), homestayId: h.id }));
  const adminToken = token((await rows("SELECT id FROM users WHERE role = 'admin' LIMIT 1"))[0].id, 'admin');
  const day = (n) => new Date(Date.now() + 19800000 + n * 864e5).toISOString().slice(0, 10);

  const server = spawn(process.execPath, ['-r', path.join(__dirname, 'no-network.js'), 'src/server.js'], { cwd: SRC, env: serverEnv, stdio: ['ignore', 'pipe', 'pipe'] });
  let serverErrors = '';
  server.stdout.resume();
  server.stderr.on('data', (d) => {
    if (serverErrors.length < 4000) serverErrors += d;
  });
  let exited = false;
  server.on('exit', () => {
    exited = true;
  });
  process.on('exit', () => server.kill('SIGKILL'));
  for (let i = 0; i < 100 && !exited; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    if ((await call('boot', 'GET', '/health')).status === 200) break;
    // eslint-disable-next-line no-await-in-loop
    await sleep(200);
  }
  if (exited) throw new Error(`API did not start:\n${serverErrors}`);
  await sleep(1500);

  const usage = () => {
    const [rss, cpu] = execFileSync('ps', ['-o', 'rss=,time=', '-p', String(server.pid)]).toString().trim().split(/\s+/);
    const parts = cpu.split(':').map(Number);
    return { mb: Number(rss) / 1024, cpu: parts.reduce((a, b) => a * 60 + b, 0) };
  };

  if (has('endpoints')) {
    const h = homestays[5];
    const o = owners[5];
    const list = [
      ['Guest: homestay list', '/api/homestays?limit=12'],
      ['Guest: explore (50)', '/api/homestays?limit=50'],
      ['Guest: map', '/api/homestays/map'],
      ['Guest: random picks', '/api/homestays?limit=8&sort=random'],
      ['Guest: homestay page', `/api/homestays/${h.slug}`],
      ['Guest: availability', `/api/homestays/${h.id}/availability?from=${day(0)}&to=${day(60)}`],
      ['Owner: dashboard', '/api/owner/dashboard', o.token],
      ['Owner: homestays', '/api/owner/homestays', o.token],
      ['Owner: bookings', '/api/owner/bookings', o.token],
      ['Owner: history', '/api/owner/bookings/history', o.token],
      ['Owner: calendar', `/api/owner/homestays/${o.homestayId}/calendar?from=${day(0)}&to=${day(29)}`, o.token],
      ['Admin: dashboard', '/api/admin/dashboard', adminToken],
      ['Admin: homestays', `/api/admin/homestays${has('paged') ? '?limit=50' : ''}`, adminToken],
      ['Admin: bookings (50)', '/api/admin/bookings?limit=50', adminToken],
      ['Admin: payments', `/api/admin/payments${has('paged') ? '?limit=50' : ''}`, adminToken],
      ['Admin: applications', `/api/admin/partner-applications${has('paged') ? '?limit=50' : ''}`, adminToken],
      ['Admin: customers (50)', '/api/admin/customers?limit=50', adminToken],
      ['Admin: owners (50)', '/api/admin/owners?limit=50', adminToken],
      ['Admin: report, 12 months', '/api/admin/reports', adminToken],
      ['Admin: report, Excel', '/api/admin/reports?format=xlsx', adminToken],
      ['Admin: report, PDF', '/api/admin/reports?format=pdf', adminToken],
    ];
    for (const [label, url, tok] of list) {
      samples = [];
      let last;
      // eslint-disable-next-line no-await-in-loop
      for (let i = 0; i < (/Excel|PDF/.test(label) ? 1 : label.includes('report') ? 3 : 15); i += 1) last = await call(label, 'GET', url, { token: tok });
      const ms = samples.map((s) => s.ms).sort((a, b) => a - b);
      console.log(`${label.padEnd(28)} ${String(last.status).padEnd(4)} median ${pct(ms, 0.5).toFixed(0).padStart(6)} ms   ${(last.bytes / 1024).toFixed(0).padStart(6)} KB   memory ${usage().mb.toFixed(0)} MB`);
    }
  } else {
    let n = 0;
    const guest = async (ip) => {
      const r = Math.random();
      if (r < 0.35) await call('list', 'GET', `/api/homestays?limit=12&page=${1 + Math.floor(Math.random() * 5)}`, { ip });
      else if (r < 0.45) await call('explore', 'GET', '/api/homestays?limit=50', { ip });
      else if (r < 0.5) await call('map', 'GET', '/api/homestays/map', { ip });
      else if (r < 0.6) await Promise.all([call('random', 'GET', '/api/homestays?limit=8&sort=random', { ip }), call('banners', 'GET', '/api/banners', { ip }), call('config', 'GET', '/api/config', { ip })]);
      else {
        const h = pick(homestays);
        await Promise.all([call('detail', 'GET', `/api/homestays/${h.slug}`, { ip }), call('availability', 'GET', `/api/homestays/${h.id}/availability?from=${day(0)}&to=${day(60)}`, { ip })]);
      }
    };
    const owner = async (ip, o) => {
      const r = Math.random();
      const get = (label, url) => call(label, 'GET', url, { token: o.token, ip });
      if (r < 0.35) await Promise.all([get('owner dashboard', '/api/owner/dashboard'), get('notifications', '/api/notifications?limit=20')]);
      else if (r < 0.6) await get('owner calendar', `/api/owner/homestays/${o.homestayId}/calendar?from=${day(0)}&to=${day(29)}`);
      else if (r < 0.8) await get('owner bookings', '/api/owner/bookings');
      else if (r < 0.9) await get('owner history', '/api/owner/bookings/history');
      else await get('owner homestays', '/api/owner/homestays');
    };
    const checkout = async (ip) => {
      const h = pick(homestays);
      n += 1;
      const res = await call('checkout', 'POST', '/api/bookings/initiate', {
        ip, json: { homestayId: h.id, slots: [{ date: day(1 + Math.floor(Math.random() * 300)), period: pick(['day', 'night']) }], guestCount: 2, guestName: 'Load', contactPhone: `9${String(n).padStart(9, '0')}` },
      });
      if (res.status !== 201) return;
      await sleep(1000);
      const paid = await call('payment', 'POST', '/api/payment/payu/webhook', { ip, form: signed(res.data.payuParams) });
      if (paid.status !== 200) samples.push({ label: 'payment not applied', ms: 0, status: 599, bytes: 0 });
    };

    for (const users of LEVELS) {
      samples = [];
      let running = true;
      const before = { q: await status('Questions'), slow: await status('Slow_queries'), use: usage() };
      let peakMb = 0;
      let peakConn = 0;
      const monitor = setInterval(async () => {
        peakMb = Math.max(peakMb, usage().mb);
        peakConn = Math.max(peakConn, (await status('Threads_connected')) - 1);
      }, 1000);
      const started = Date.now();
      const people = Array.from({ length: users }, async (_, i) => {
        const ip = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
        if (!has('max')) await sleep(Math.random() * 3000);
        while (running) {
          const kind = i % 10;
          if (kind < 6) await guest(ip);
          else if (kind < 9) await owner(ip, owners[i % owners.length]);
          else await checkout(`10.200.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`);
          if (!has('max')) await sleep(1000 + Math.random() * 2000);
        }
      });
      await sleep(SECONDS * 1000);
      running = false;
      await Promise.all(people);
      clearInterval(monitor);
      const secs = (Date.now() - started) / 1000;
      const after = { q: await status('Questions'), slow: await status('Slow_queries'), use: usage() };
      const ms = samples.map((s) => s.ms).sort((a, b) => a - b);
      // 409: the slot was already taken, a correct answer.
      const bad = samples.filter((s) => s.status === 0 || s.status === 429 || s.status >= 500);
      console.log(
        `\n${users} users: ${samples.length} requests (${(samples.length / secs).toFixed(0)}/s)  p50 ${pct(ms, 0.5).toFixed(0)}  p95 ${pct(ms, 0.95).toFixed(0)}  p99 ${pct(ms, 0.99).toFixed(0)}  max ${ms[ms.length - 1].toFixed(0)} ms` +
          `\n  errors ${bad.length} (${((bad.length / samples.length) * 100).toFixed(2)}%)  API CPU ${(((after.use.cpu - before.use.cpu) / secs) * 100).toFixed(0)}% of a core  memory peak ${peakMb.toFixed(0)} MB` +
          `  DB connections peak ${peakConn}  queries ${((after.q - before.q) / secs).toFixed(0)}/s  slow (>200 ms) ${after.slow - before.slow}`
      );
      const byLabel = new Map();
      samples.forEach((s) => byLabel.set(s.label, [...(byLabel.get(s.label) || []), s.ms]));
      console.log(
        '  p95 by request: ' +
          [...byLabel].map(([l, v]) => [l, pct(v.sort((a, b) => a - b), 0.95)]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, v]) => `${l} ${v.toFixed(0)}`).join(', ')
      );
      if (bad.length) console.log('  errors by request:', JSON.stringify(bad.reduce((a, s) => ({ ...a, [`${s.label} ${s.status}`]: (a[`${s.label} ${s.status}`] || 0) + 1 }), {})));
      await sleep(3000);
    }
  }
  if (serverErrors) console.log(`\nAPI log (errors):\n${serverErrors.slice(0, 1500)}`);
  await db.end();
  server.kill('SIGTERM');
  await sleep(500);
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
