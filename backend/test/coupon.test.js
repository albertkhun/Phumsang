// Coupons: fixed, % and ₹ off per person, for day stays, night stays or both.
const { useTestEnv } = require('./helpers/env');

useTestEnv('phumsang_coupon_test');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, day } = require('./helpers/app');

let t;
let admin;
let owner;
let h; // ₹400 a day, ₹500 a night, per person; the advance is ₹500 per slot
let n = 0;

before(async () => {
  t = await startApp();
  admin = await t.createAdmin();
  owner = await t.createOwner();
  h = await t.createHomestay(owner.user.id, { dayPrice: 400, nightPrice: 500 });
});
after(() => t.stop());

const save = (fields) => {
  n += 1;
  return t.request('POST', '/api/admin/coupons', { token: admin.token, body: { code: `TEST${n}`, discountType: 'per_person', value: 50, ...fields } });
};
const coupon = async (fields) => {
  const res = await save(fields);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
};
const DAY = { date: day(5), period: 'day' };
const NIGHT = { date: day(5), period: 'night' };
const request = (c, slots, guestCount, homestay) => ({
  couponCode: c.code, homestayId: homestay.id, slots, guestCount, guestName: 'Asha', contactPhone: '9000000002',
});
const preview = (c, slots = [NIGHT], guestCount = 2, homestay = h) =>
  t.request('POST', '/api/coupons/validate', { body: request(c, slots, guestCount, homestay) });
const discountOf = async (...args) => {
  const res = await preview(...args);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data.discountAmount;
};
const refused = async (pattern, ...args) => {
  const res = await preview(...args);
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.match(res.body.message, pattern);
};

test('₹50 off per person: the preview and the saved booking agree', async () => {
  const c = await coupon({ stayType: 'night' });
  const { data } = (await preview(c)).body;
  assert.deepEqual([data.totalAmount, data.discountAmount, data.advanceAmount, data.remainingAmount], [1000, 100, 500, 400]);
  assert.equal(await discountOf(c, [NIGHT], 5), 250);

  const res = await t.request('POST', '/api/bookings/initiate', { body: request(c, [NIGHT], 2, h) });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const saved = await t.Booking.findOne({ where: { bookingId: res.body.data.booking.bookingId } });
  assert.deepEqual([saved.totalAmount, saved.discountAmount, saved.advanceAmount], [1000, 100, 500]);
});

test('day, night or both: only the matching slots are discounted', async () => {
  const both = [DAY, NIGHT]; // 4 guests: ₹1,600 + ₹2,000, balance ₹2,600
  const cases = [
    [{ discountType: 'per_person', value: 50 }, { all: 400, day: 200, night: 200 }],
    [{ discountType: 'percent', value: 10 }, { all: 360, day: 160, night: 200 }],
    [{ discountType: 'fixed', value: 1800 }, { all: 1800, day: 1600, night: 1800 }],
  ];
  for (const [fields, expected] of cases) {
    for (const [stayType, amount] of Object.entries(expected)) {
      assert.equal(await discountOf(await coupon({ ...fields, stayType }), both, 4), amount, `${fields.discountType} ${stayType}`);
    }
  }
});

test('a coupon is refused for the other stay and for homestays that are not selected', async () => {
  await refused(/only for night stays/, await coupon({ stayType: 'night' }), [DAY], 4);
  await refused(/only for day stays/, await coupon({ stayType: 'day' }), [NIGHT], 4);

  const other = await t.createHomestay(owner.user.id, { nightPrice: 500 });
  const one = await coupon({ appliesToAll: false, homestayIds: [h.id] });
  assert.equal(await discountOf(one), 100);
  await refused(/cannot be used for this homestay/, one, [NIGHT], 2, other);
  assert.equal(await discountOf(await coupon({}), [NIGHT], 2, other), 100);
});

test('it comes off the price after other discounts, and never below zero', async () => {
  const cheap = await t.createHomestay(owner.user.id, { dayPrice: 400, nightPrice: 500 });
  await t.HomestayDiscount.create({ homestayId: cheap.id, name: 'Sale', nightPrice: 300, scheduleType: 'always', isActive: true });
  const { data } = (await preview(await coupon({}), [NIGHT], 4, cheap)).body;
  assert.deepEqual([data.totalAmount, data.discountAmount, data.remainingAmount], [1200, 200, 500]);

  // More than a night costs: only that night's ₹300 per person comes off.
  const big = await coupon({ value: 1000, stayType: 'night' });
  assert.equal(await discountOf(big, [DAY, NIGHT], 4, cheap), 1200);
});

test('it never touches the advance', async () => {
  const c = await coupon({});
  await refused(/no balance left/, c, [NIGHT], 1); // ₹500 stay, ₹500 advance
  const h540 = await t.createHomestay(owner.user.id, { nightPrice: 540 });
  assert.equal(await discountOf(c, [NIGHT], 1, h540), 40); // only ₹40 is left to pay
});

test('Phumsang-funded coupons are added to the payout, owner-funded ones are not', async () => {
  const { quoteOnlineBooking } = require('../src/services/quoteService');
  const payout = async (couponCode) => (await quoteOnlineBooking({ homestay: h, slots: [NIGHT], guestCount: 2, couponCode })).ownerPayoutAmount;
  const plain = await payout(null);
  assert.equal(await payout((await coupon({ fundedBy: 'platform' })).code), plain + 100);
  assert.equal(await payout((await coupon({ fundedBy: 'owner' })).code), plain);
});

test('the admin form: what is saved, changed and refused', async () => {
  const c = await coupon({ stayType: 'night', maxDiscount: 20 });
  assert.deepEqual([c.discountType, c.value, c.stayType, c.maxDiscount], ['per_person', 50, 'night', null]);
  const edited = await t.request('PUT', `/api/admin/coupons/${c._id}`, { token: admin.token, body: { ...c, stayType: 'day' } });
  assert.equal(edited.body.data.stayType, 'day');

  assert.equal((await coupon({ discountType: 'fixed', value: 200 })).stayType, 'all'); // sent without one
  for (const bad of [{ stayType: 'evening' }, { stayType: ['day'] }, { discountType: 'each' }, { value: 0 }]) {
    assert.equal((await save(bad)).status, 422, JSON.stringify(bad));
  }
});
