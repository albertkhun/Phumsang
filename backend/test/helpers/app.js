// Starts the real Express app on a random port against a fresh test database,
// with small helpers to create people, homestays and signed PayU results.
// Call useTestEnv() (./env) before requiring this file.
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const recreateDatabase = async () => {
  const { DB_HOST: host, DB_PORT: port, DB_USER: user, DB_PASSWORD: password, DB_NAME: name } = process.env;
  if (!/_test$/.test(name || '') || !['127.0.0.1', 'localhost'].includes(host)) {
    throw new Error('Refusing to recreate a database that is not a local _test database.');
  }
  const conn = await mysql.createConnection({ host, port: Number(port), user, password });
  await conn.query(`DROP DATABASE IF EXISTS \`${name}\``);
  await conn.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();
};

const startApp = async () => {
  await recreateDatabase();
  const { connectDB, sequelize } = require('../../src/config/db');
  await connectDB();
  const models = require('../../src/models');
  const app = require('../../src/app');
  const { signToken } = require('../../src/utils/jwt');
  const env = require('../../src/config/env');

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  // { status, body, location }
  const request = async (method, path, { token, body, form } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';
    if (form) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    const res = await fetch(base + path, {
      method,
      headers,
      redirect: 'manual',
      body: body ? JSON.stringify(body) : form ? new URLSearchParams(form).toString() : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* redirects have no JSON body */
    }
    return { status: res.status, body: json, location: res.headers.get('location') };
  };

  let n = 0;
  const createUser = async (fields = {}) => {
    n += 1;
    const user = await models.User.create({
      fullName: `Person ${n}`,
      email: `person${n}@example.test`,
      phone: `+9190000${String(n).padStart(5, '0')}`,
      ...fields,
    });
    return { user, token: signToken({ id: user.id, role: user.role }) };
  };
  const createOwner = (fields = {}) => createUser({ role: 'owner', isApprovedOwner: true, plan: 'pro', planEndsAt: new Date(Date.now() + 9e9), ...fields });
  const createAdmin = () => createUser({ role: 'admin' });
  const createHomestay = (ownerId, fields = {}) => {
    n += 1;
    return models.Homestay.create({
      ownerId,
      title: `Homestay ${n}`,
      slug: `homestay-${n}`,
      address: 'Thanga, Loktak',
      maxGuests: 6,
      dayPrice: 1000,
      nightPrice: 1500,
      coverImage: { url: 'https://img.test/c.jpg', publicId: 'c' },
      images: [{ url: 'https://img.test/1.jpg', publicId: '1' }],
      contactName: 'Owner',
      contactPhone: '9000000000',
      ...fields,
    });
  };

  // Goes through the real checkout endpoint's service calls, without the
  // per-IP checkout limit getting in the way of concurrency tests.
  const { createBooking } = require('../../src/services/bookingService');
  const pendingBooking = (homestay, slots, fields = {}) => {
    n += 1;
    return createBooking(
      {
        guestId: null,
        guestName: `Guest ${n}`,
        contactPhone: '+919111111111',
        homestayId: homestay.id,
        guestCount: 2,
        source: 'online',
        totalAmount: 3000,
        advanceAmount: 500,
        ownerPayoutAmount: 450,
        payuTxnId: `PHX-${crypto.randomBytes(8).toString('hex')}`,
        paymentStatus: 'pending',
        status: 'pending_payment',
        ...fields,
      },
      slots
    );
  };

  // A PayU POST body signed the way PayU signs it.
  const signedPayU = (fields) => {
    const b = {
      key: env.payu.key, txnid: '', amount: '500.00', productinfo: 'Advance', firstname: 'Guest',
      email: 'g@example.test', status: 'success', mihpayid: 'M1', mode: 'UPI',
      udf1: '', udf2: '', udf3: '', udf4: '', udf5: '', ...fields,
    };
    b.hash = crypto
      .createHash('sha512')
      .update([env.payu.salt, b.status, '', '', '', '', '', b.udf5, b.udf4, b.udf3, b.udf2, b.udf1, b.email, b.firstname, b.productinfo, b.amount, b.txnid, b.key].join('|'))
      .digest('hex');
    return b;
  };
  const payuFor = (booking, fields = {}) =>
    signedPayU({ txnid: booking.payuTxnId, udf1: booking.bookingId, amount: Number(booking.advanceAmount).toFixed(2), ...fields });
  const webhook = (form) => request('POST', '/api/payment/payu/webhook', { form });

  const stop = async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    // Alerts are sent in the background: let them finish before closing.
    await new Promise((resolve) => setTimeout(resolve, 500));
    await sequelize.close();
  };

  return {
    ...models, env, base, request, createUser, createOwner, createAdmin, createHomestay,
    pendingBooking, signedPayU, payuFor, webhook, stop, signToken,
  };
};

const { todayIST, addDays } = require('../../src/utils/dates');

const day = (offset) => addDays(todayIST(), offset);
const countBy = (list) => list.reduce((acc, x) => ({ ...acc, [x]: (acc[x] || 0) + 1 }), {});

module.exports = { startApp, day, countBy };
