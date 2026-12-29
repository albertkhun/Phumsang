const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const { useTestEnv } = require('./helpers/env');

useTestEnv('phumsang_admin_test');
const { startApp, day } = require('./helpers/app');

let t;
let admin;
let owners;
let guest;
const PAYMENTS = 1300;
before(async () => {
  t = await startApp();
  admin = await t.createAdmin();
  guest = await t.createUser();
  owners = [await t.createOwner({ fullName: 'Ibomcha' }), await t.createOwner({ fullName: 'Tomba' })];
  const homestays = [await t.createHomestay(owners[0].user.id), await t.createHomestay(owners[1].user.id)];
  const rows = Array.from({ length: PAYMENTS }, (_, i) => ({
    bookingId: `T${i}`, guestName: `Guest ${i % 7}`, contactPhone: `+91900000000${i % 7}`, homestayId: homestays[i % 2].id, guestCount: 2, source: 'online',
    totalAmount: 1000, advanceAmount: 100, platformFee: 10, platformFeeGst: 1.8, ownerPayoutAmount: 88.2, payuTxnId: `X${i}`, paymentStatus: 'paid',
    payoutStatus: i % 4 ? 'pending' : 'paid', status: i % 10 ? 'confirmed' : 'cancelled', confirmedAt: new Date(Date.now() - i * 60000), accessToken: 'x',
  }));
  const saved = await t.Booking.bulkCreate(rows);
  await t.BookingSlot.bulkCreate(saved.map((b, i) => ({ bookingId: b.id, date: day(1), period: i % 2 ? 'day' : 'night' })));
});
after(() => t.stop());

const get = (path, token = admin.token) => t.request('GET', path, { token });
const download = async (path) => {
  const res = await fetch(t.base + path, { headers: { Authorization: `Bearer ${admin.token}` } });
  assert.equal(res.status, 200);
  return Buffer.from(await res.arrayBuffer());
};

test('payment totals cover every payment, not just the page shown', async () => {
  const { summary, items } = (await get('/api/admin/payments?limit=50')).body.data;
  assert.equal(items.length, 50);
  assert.equal(summary.paidCount, PAYMENTS);
  assert.equal(summary.collected, PAYMENTS * 100);
  assert.equal(summary.platformFees, Math.round(PAYMENTS * 0.9 * 11.8 * 100) / 100);
  const one = (await get('/api/admin/payments?q=Tomba&limit=50')).body.data;
  assert.equal(one.summary.paidCount, PAYMENTS / 2);
});

test('paging payments shows each one once', async () => {
  const seen = new Set();
  for (let offset = 0; ; offset += 200) {
    const { items } = (await get(`/api/admin/payments?limit=200&offset=${offset}`)).body.data;
    items.forEach((p) => seen.add(p.bookingId));
    if (items.length < 200) break;
  }
  assert.equal(seen.size, PAYMENTS);
});

test('the report adds up, and says how many rows it leaves out', async () => {
  const report = (await get('/api/admin/reports')).body.data;
  const live = PAYMENTS * 0.9;
  const value = (label) => report.summary.find((s) => s.label === label).value;
  assert.equal(value('Bookings'), live);
  assert.equal(value('Cancelled'), PAYMENTS - live);
  assert.equal(value('Booking value (after discounts)'), live * 1000);
  const section = (key) => report.sections.find((s) => s.key === key);
  assert.deepEqual(section('owners').rows.map((r) => r.owner).sort(), ['Ibomcha', 'Tomba']);
  assert.equal(section('owners').rows.reduce((s, r) => s + r.bookings, 0), live);
  assert.equal(section('customers').rows.length, 7);
  assert.equal(section('bookings').total, PAYMENTS);
  assert.ok(section('bookings').rows.length < PAYMENTS);
  assert.match(section('bookings').rows[0].slotsText, /^\d{4}-\d{2}-\d{2} (day|night)$/);
});

test('exports contain every booking', async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await download('/api/admin/reports?format=xlsx'));
  const ws = wb.getWorksheet('Booking report');
  assert.equal(ws.rowCount, PAYMENTS + 1);
  assert.equal(new Set(ws.getColumn(1).values.slice(2)).size, PAYMENTS);
  assert.equal(wb.getWorksheet('Summary').getCell('B2').value, PAYMENTS * 0.9);
  assert.equal(ws.getColumn(10).numFmt, '"₹"#,##0.00');

  const payments = new ExcelJS.Workbook();
  await payments.xlsx.load(await download('/api/admin/payments?format=xlsx'));
  assert.equal(payments.getWorksheet('Payments').rowCount, PAYMENTS + 1);

  const pdf = await download('/api/admin/reports?format=pdf');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(pdf.subarray(-10).toString(), /%%EOF/);
});

test('an owner\'s report has only their bookings', async () => {
  const mine = (await get('/api/owner/reports', owners[0].token)).body.data;
  const total = await t.Booking.count({ include: [{ model: t.Homestay, as: 'homestay', where: { ownerId: owners[0].user.id } }] });
  assert.equal(mine.sections.find((s) => s.key === 'bookings').total, total);
  assert.equal(total, PAYMENTS / 2);
});

test('admin screens are closed to owners, guests and visitors', async () => {
  const paths = ['/api/admin/dashboard', '/api/admin/homestays', '/api/admin/payments', '/api/admin/reports', '/api/admin/customers', '/api/admin/users'];
  for (const path of paths) {
    assert.equal((await t.request('GET', path)).status, 401, path);
    assert.equal((await get(path, guest.token)).status, 403, path);
    assert.equal((await get(path, owners[0].token)).status, 403, path);
  }
  assert.equal((await get('/api/owner/dashboard', guest.token)).status, 403);
  assert.equal((await get('/api/owner/dashboard')).status, 403);
});

test('homestay lists are paged; the picker list is complete and light', async () => {
  for (let i = 0; i < 5; i += 1) await t.createHomestay(owners[0].user.id);
  assert.equal((await get('/api/admin/homestays?limit=3')).body.data.length, 3);
  const [first] = (await get('/api/admin/homestays?limit=3')).body.data;
  assert.equal(first.images, undefined);
  const options = (await get('/api/admin/homestays?view=options')).body.data;
  assert.equal(options.length, 7);
  assert.deepEqual(Object.keys(options[0]).sort(), ['_id', 'dayPrice', 'id', 'kitchenCharge', 'nightPrice', 'status', 'stayTimes', 'title']);
});

test('a coupon with an invalid minimum amount is refused', async () => {
  const body = { code: 'SAVE10', discountType: 'fixed', value: 10, minBookingAmount: 'abc' };
  const post = (b) => t.request('POST', '/api/admin/coupons', { token: admin.token, body: b });
  assert.equal((await post(body)).status, 422);
  assert.equal((await post({ ...body, minBookingAmount: '' })).status, 201);
});

test('problems are answered with the right status and a helpful message', async () => {
  const { errorHandler } = require('../src/middleware/errorMiddleware');
  const answer = (err) => {
    const out = {};
    const res = { set() {}, status(code) { out.status = code; return this; }, json(b) { out.message = b.message; } };
    const { error } = console;
    console.error = () => {};
    try {
      errorHandler(err, {}, res, () => {});
    } finally {
      console.error = error;
    }
    return out;
  };
  assert.equal(answer({ name: 'MulterError', code: 'LIMIT_FILE_SIZE', message: 'File too large' }).status, 413);
  assert.equal(answer({ name: 'SequelizeConnectionAcquireTimeoutError', message: 'x' }).status, 503);
  assert.equal(answer({ name: 'SequelizeDatabaseError', parent: { code: 'ER_DATA_TOO_LONG' }, message: 'x' }).status, 400);
  assert.equal((await get('/api/admin/homestays/not-a-real-id')).status, 404);
});
