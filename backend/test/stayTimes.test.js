// Check-in / check-out times: the common ones, one homestay's own, and the
// copy each booking keeps.
const { useTestEnv } = require('./helpers/env');

useTestEnv('phumsang_staytimes_test');
const { test, before, after, beforeEach, describe, mock } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, day } = require('./helpers/app');

const DEFAULTS = { dayCheckIn: '11:30', dayCheckOut: '16:30', nightCheckIn: '16:30', nightCheckOut: '11:30' };
const EARLY = { dayCheckIn: '09:00', dayCheckOut: '15:00', nightCheckIn: '17:00', nightCheckOut: '08:30' };
const OWN = { dayCheckIn: '10:00', dayCheckOut: '16:00', nightCheckIn: '18:15', nightCheckOut: '09:45' };

let app;
let admin;
let owner;
let guest;
let a;
let b;
let offset = 1;

before(async () => {
  app = await startApp();
  admin = await app.createAdmin();
  owner = await app.createOwner();
  guest = await app.createUser();
  a = await app.createHomestay(owner.user.id);
  b = await app.createHomestay(owner.user.id);
});
after(() => app.stop());

const setCommon = (stayTimes, token = admin.token) => app.request('PUT', '/api/admin/settings', { token, body: { stayTimes } });
const setOwn = (homestay, stayTimes, token = admin.token) =>
  app.request('PATCH', `/api/admin/homestays/${homestay.id}/stay-times`, { token, body: { stayTimes } });
const guestSees = async (homestay) => (await app.request('GET', `/api/homestays/${homestay.id}`)).body.data.stayTimes;
const book = async (homestay, slots) => {
  const res = await app.request('POST', '/api/bookings/initiate', { token: guest.token, body: { homestayId: homestay.id, slots, guestCount: 2 } });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.booking.bookingId;
};
const booking = async (id) => (await app.request('GET', `/api/bookings/${id}`, { token: guest.token })).body.data;
const nextDate = () => day((offset += 2));

beforeEach(async () => {
  assert.equal((await setCommon(DEFAULTS)).status, 200);
  assert.equal((await setOwn(a, null)).status, 200);
  assert.equal((await setOwn(b, null)).status, 200);
});

test('the defaults apply before any admin has saved times', async () => {
  await app.Setting.destroy({ where: { key: 'stayTimes' } });
  const settings = require('../src/services/settingsService');
  assert.deepEqual(settings.DEFAULTS.stayTimes, DEFAULTS);
  assert.deepEqual(await guestSees(a), DEFAULTS);
});

test('common times reach every homestay at once, except those with their own', async () => {
  assert.equal((await setOwn(b, OWN)).status, 200);
  assert.deepEqual(await guestSees(a), DEFAULTS); // now kept in memory
  assert.deepEqual(await guestSees(b), OWN);

  assert.equal((await setCommon(EARLY)).status, 200);
  assert.deepEqual(await guestSees(a), EARLY);
  assert.deepEqual(await guestSees(b), OWN);

  const mine = (await app.request('GET', '/api/owner/homestays', { token: owner.token })).body.data;
  assert.deepEqual(mine.find((h) => h._id === a.id).stayTimes, EARLY);
  assert.deepEqual(mine.find((h) => h._id === b.id).stayTimes, OWN);

  assert.equal((await setOwn(b, null)).status, 200);
  assert.deepEqual(await guestSees(b), EARLY);
});

test('admin screens tell a homestay\'s own times from the common ones', async () => {
  await setOwn(b, OWN);
  const options = (await app.request('GET', '/api/admin/homestays?view=options', { token: admin.token })).body.data;
  assert.equal(options.find((h) => h._id === a.id).stayTimes, null);
  assert.deepEqual(options.find((h) => h._id === b.id).stayTimes, OWN);
  const detail = (await app.request('GET', `/api/admin/homestays/${a.id}`, { token: admin.token })).body.data;
  assert.equal(detail.stayTimes, null);
  assert.deepEqual(detail.defaultStayTimes, DEFAULTS);
});

test('invalid times are refused and change nothing', async () => {
  const bad = [
    {}, 'x', [], { ...DEFAULTS, dayCheckIn: '25:00' }, { ...DEFAULTS, nightCheckOut: '' }, { ...DEFAULTS, dayCheckIn: '9:00' },
    { ...DEFAULTS, dayCheckIn: '16:30' }, { ...DEFAULTS, dayCheckOut: '10:00' },
  ];
  for (const times of bad) {
    assert.equal((await setOwn(a, times)).status, 422, `own ${JSON.stringify(times)}`);
    assert.equal((await setCommon(times)).status, 422, `common ${JSON.stringify(times)}`);
  }
  assert.equal((await setCommon(null)).status, 422);
  assert.equal((await setOwn(a, undefined)).status, 422);
  assert.equal((await setOwn({ id: '00000000-0000-4000-8000-000000000000' }, OWN)).status, 404);
  assert.deepEqual(await guestSees(a), DEFAULTS);
});

test('only an admin can use the admin times routes', async () => {
  for (const token of [owner.token, guest.token, undefined]) {
    const want = token ? 403 : 401;
    assert.equal((await app.request('PATCH', `/api/admin/homestays/${a.id}/stay-times`, { token, body: { stayTimes: OWN } })).status, want);
    assert.equal((await app.request('PUT', '/api/admin/settings', { token, body: { stayTimes: OWN } })).status, want);
  }
  assert.deepEqual(await guestSees(a), DEFAULTS);
});

const ownerEdit = (homestay, body, token = owner.token) => app.request('PUT', `/api/owner/homestays/${homestay.id}`, { token, body });

test('an owner sets the times of their own homestay', async () => {
  assert.deepEqual(await guestSees(a), DEFAULTS); // now kept in memory
  // As the form sends them: JSON text next to the other fields.
  const edit = await ownerEdit(a, { rooms: 3, stayTimes: JSON.stringify(OWN) });
  assert.equal(edit.status, 200, JSON.stringify(edit.body));
  assert.equal(edit.body.data.rooms, 3);
  assert.deepEqual(await guestSees(a), OWN);
  assert.deepEqual(await guestSees(b), DEFAULTS);

  // An edit without times, and new common times, leave them alone.
  assert.equal((await ownerEdit(a, { rooms: 4 })).status, 200);
  await setCommon(EARLY);
  assert.deepEqual(await guestSees(a), OWN);

  const other = await app.createOwner();
  assert.equal((await ownerEdit(a, { stayTimes: EARLY }, other.token)).status, 403);
  assert.deepEqual(await guestSees(a), OWN);
});

test('an owner who picks the common times keeps following them', async () => {
  await ownerEdit(a, { stayTimes: OWN });
  assert.equal((await ownerEdit(a, { stayTimes: DEFAULTS })).status, 200);
  await setCommon(EARLY);
  assert.deepEqual(await guestSees(a), EARLY);
});

test('invalid times from an owner are refused and change nothing', async () => {
  for (const times of ['', 'null', '{oops', null, {}, { ...OWN, dayCheckIn: '25:00' }, { ...OWN, dayCheckOut: '09:00' }]) {
    const res = await ownerEdit(a, { title: 'Not saved', stayTimes: times });
    assert.equal(res.status, 422, JSON.stringify(times));
  }
  assert.deepEqual(await guestSees(a), DEFAULTS);
  assert.notEqual((await app.request('GET', `/api/homestays/${a.id}`)).body.data.title, 'Not saved');
});

test('a new homestay is created with the times its owner chose, or follows the common ones', async () => {
  const { createHomestay } = require('../src/controllers/homestayController');
  // Photos need Cloudinary, so the controller is called as if they were uploaded.
  const create = async (extra) => {
    const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
    await createHomestay({
      user: owner.user,
      body: { title: `New ${(offset += 1)}`, address: 'Champu', dayPrice: '1000', nightPrice: '1500', kitchenCharge: '', boatPickupCharge: '', contactName: 'O', contactPhone: '9000000001', ...extra },
      files: { coverImage: [{ path: 'http://x/c.jpg', filename: 'c' }], galleryImages: [{ path: 'http://x/g.jpg', filename: 'g' }] },
    }, res, (err) => { throw err; });
    return res;
  };
  const own = await create({ stayTimes: JSON.stringify(OWN) });
  assert.equal(own.code, 201, JSON.stringify(own.body));
  assert.deepEqual((await app.Homestay.findByPk(own.body.data.id)).stayTimes, OWN);
  for (const extra of [{}, { stayTimes: JSON.stringify(DEFAULTS) }]) {
    const res = await create(extra);
    assert.equal(res.code, 201);
    assert.equal((await app.Homestay.findByPk(res.body.data.id)).stayTimes, null);
  }
  const before = await app.Homestay.count();
  assert.equal((await create({ stayTimes: '{}' })).code, 422);
  assert.equal(await app.Homestay.count(), before);
});

test('the public settings carry the common times, for the add-homestay form', async () => {
  await setCommon(EARLY);
  assert.deepEqual((await app.request('GET', '/api/config')).body.data.stayTimes, EARLY);
});

test('a booking keeps the times it was made with', async () => {
  await setOwn(b, OWN);
  const [d1, d2] = [nextDate(), nextDate()];
  const dayStay = await book(a, [{ date: d1, period: 'day' }]);
  const nightStay = await book(b, [{ date: d2, period: 'night' }]);
  await setCommon(EARLY);
  await setOwn(b, null);

  assert.deepEqual((await booking(dayStay)).stay, { checkInDate: d1, checkInTime: '11:30', checkOutDate: d1, checkOutTime: '16:30' });
  const after = require('../src/utils/dates').addDays(d2, 1);
  assert.deepEqual((await booking(nightStay)).stay, { checkInDate: d2, checkInTime: '18:15', checkOutDate: after, checkOutTime: '09:45' });

  const later = await book(a, [{ date: d1, period: 'day' }]);
  assert.equal((await booking(later)).stay.checkInTime, '09:00');
});

test('a booking made before times were recorded shows the original defaults', async () => {
  const date = nextDate();
  const old = await app.pendingBooking(a, [{ date, period: 'day' }], { guestId: guest.user.id });
  assert.equal((await app.Booking.findByPk(old.id)).stayTimes, null);
  await setCommon(EARLY);
  assert.deepEqual((await booking(old.bookingId)).stay, { checkInDate: date, checkInTime: '11:30', checkOutDate: date, checkOutTime: '16:30' });
});

test('an offline booking over several slots runs from the first to the last, and the messages say so', async () => {
  const d1 = day(200);
  const d2 = day(201);
  const res = await app.request('POST', `/api/owner/homestays/${a.id}/offline-bookings`, {
    token: owner.token,
    body: { slots: [{ date: d2, period: 'night' }, { date: d1, period: 'day' }], guestName: 'Walk In', contactPhone: '9876543210', guestCount: 2, totalAmount: 5000 },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const { bookingId, stay } = res.body.data.booking;
  assert.deepEqual(stay, { checkInDate: d1, checkInTime: '11:30', checkOutDate: day(202), checkOutTime: '11:30' });

  const mine = (await app.request('GET', `/api/owner/bookings/${bookingId}`, { token: owner.token })).body.data;
  assert.deepEqual(mine.stay, stay);
  const detail = (await app.request('GET', `/api/admin/bookings/${bookingId}`, { token: admin.token })).body.data;
  assert.deepEqual(detail.stay, stay);
  const { text } = detail.messages.find((m) => m.key === 'booking_confirmation');
  assert.match(text, /Check-in: .*, 11:30 am/);
  assert.match(text, /Check-out: .*, 11:30 am/);
});

describe('online booking closes one hour before check-in', () => {
  // A day inside the booking window, at a chosen India time.
  const TODAY = day(20);
  const TOMORROW = day(21);
  const at = (time, date = TODAY) => {
    mock.timers.reset();
    mock.timers.enable({ apis: ['Date'], now: Date.parse(`${date}T${time}+05:30`) });
  };
  let owner2;
  const fresh = async (stayTimes = null) => app.createHomestay(owner2.user.id, { stayTimes, title: `Cutoff ${(offset += 1)}` });
  const checkout = (h, period, date = TODAY, path = '/api/bookings/initiate', extra = {}) =>
    app.request('POST', path, {
      body: { homestayId: h.id, slots: [{ date, period }], guestCount: 2, guestName: 'Asha', contactPhone: '9000000002', ...extra },
    });
  const calendar = async (h, date = TODAY) =>
    (await app.request('GET', `/api/homestays/${h.id}/availability?from=${date}&to=${date}`)).body.data.slots[0];
  const found = async (h, types = '', date = TODAY) =>
    (await app.request('GET', `/api/homestays?limit=50&date=${date}&types=${types}&search=${encodeURIComponent(h.title.split(' ')[1])}`)).body.data.homestays.some((x) => x._id === h.id);

  before(async () => {
    owner2 = await app.createOwner({ planEndsAt: new Date(Date.now() + 9e10) });
  });
  after(() => mock.timers.reset());

  for (const [period, open, shut] of [['day', '10:30:59', '10:31:00'], ['night', '15:30:59', '15:31:00']]) {
    test(`${period} stay: open at ${open.slice(0, 5)}, closed at ${shut.slice(0, 5)}`, async () => {
      const h = await fresh();
      at(open);
      assert.equal((await calendar(h))[period].status, 'available');
      assert.equal(await found(h, period), true);
      assert.equal((await checkout(h, period)).status, 201);

      at(shut);
      const slot = (await calendar(h))[period];
      assert.equal(slot.status, 'closed');
      assert.equal(slot.reason, 'cutoff');
      assert.equal(await found(h, period), false);
      const refused = await checkout(h, period);
      assert.equal(refused.status, 409);
      assert.match(refused.body.message, new RegExp(`${period} stay closed at ${period === 'day' ? '10:30 am' : '3:30 pm'}`));
      const coupon = await checkout(h, period, TODAY, '/api/coupons/validate', { couponCode: 'ANY' });
      assert.equal(coupon.status, 409);
      assert.equal((await checkout(h, period, TOMORROW)).status, 201);
      assert.equal((await calendar(h, TOMORROW))[period].status, 'available');
    });
  }

  test('between the two cutoffs only the night stay is left; after both, nothing', async () => {
    const h = await fresh();
    at('12:00:00');
    assert.equal((await checkout(h, 'day')).status, 409);
    assert.equal((await checkout(h, 'night')).status, 201);
    assert.equal(await found(h), true);
    assert.equal(await found(h, 'day,night'), false);
    at('23:00:00');
    assert.equal(await found(h), false);
    assert.equal(await found(h, '', TOMORROW), true);
  });

  test('a homestay with its own times closes at its own hour', async () => {
    const h = await fresh(OWN); // night check-in 18:15
    at('17:15:30');
    assert.equal((await checkout(h, 'night')).status, 201);
    assert.equal(await found(h, 'night'), true);
    at('17:16:00');
    assert.equal((await checkout(h, 'night')).status, 409);
    assert.equal(await found(h, 'night'), false);
  });

  test('a check-in just after midnight closes the evening before', () => {
    const { isBookingClosed, bookingClosesAt } = require('../src/utils/stayTimes');
    const times = { ...DEFAULTS, dayCheckIn: '00:30' };
    const slot = { date: '2027-03-02', period: 'day' };
    assert.equal(isBookingClosed(slot, times, Date.parse('2027-03-01T23:30:00+05:30')), false);
    assert.equal(isBookingClosed(slot, times, Date.parse('2027-03-01T23:31:00+05:30')), true);
    assert.equal(bookingClosesAt(slot, times), '11:30 pm');
  });

  test('owners can still add a walk-in, and their calendar shows the slot as free', async () => {
    const h = await fresh();
    at('20:00:00');
    const cal = await app.request('GET', `/api/owner/homestays/${h.id}/calendar?from=${TODAY}&to=${TODAY}`, { token: owner2.token });
    // Tokens last for days, so the moved clock may have ended this one.
    const token = cal.status === 401 ? app.signToken({ id: owner2.user.id, role: 'owner' }) : owner2.token;
    const again = await app.request('GET', `/api/owner/homestays/${h.id}/calendar?from=${TODAY}&to=${TODAY}`, { token });
    assert.equal(again.body.data.slots[0].night.status, 'available');
    const res = await app.request('POST', `/api/owner/homestays/${h.id}/offline-bookings`, {
      token,
      body: { slots: [{ date: TODAY, period: 'night' }], guestName: 'Walk In', contactPhone: '9876543210', guestCount: 2, totalAmount: 3000 },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
  });

  test('a payment started in time still confirms after the cutoff', async () => {
    const h = await fresh();
    at('15:30:00');
    const res = await checkout(h, 'night');
    assert.equal(res.status, 201);
    at('15:40:00');
    const saved = await app.Booking.findOne({ where: { bookingId: res.body.data.booking.bookingId } });
    await app.webhook(app.payuFor(saved));
    await saved.reload();
    assert.equal(saved.status, 'confirmed');
  });
});
