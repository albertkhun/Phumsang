const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { useTestEnv } = require('./helpers/env');

useTestEnv('phumsang_booking_test');
const { startApp, day, countBy } = require('./helpers/app');

let t;
let owner;
before(async () => {
  t = await startApp();
  owner = await t.createOwner();
});
after(() => t.stop());

const slotsOf = (homestayId) => t.Slot.findAll({ where: { homestayId }, raw: true });

// No unit may be held by anything but the confirmed booking that covers it.
const assertCalendarMatchesBookings = async (homestayId) => {
  const bookings = await t.Booking.findAll({ where: { homestayId, status: ['confirmed', 'completed'] }, include: [{ model: t.BookingSlot, as: 'slots' }] });
  const held = new Map((await slotsOf(homestayId)).filter((s) => s.status === 'booked').map((s) => [`${s.date}|${s.period}`, s.bookingId]));
  const seen = new Set();
  bookings.forEach((b) =>
    b.slots.forEach((s) => {
      const key = `${s.date}|${s.period}`;
      assert.ok(!seen.has(key), `two live bookings hold ${key}`);
      seen.add(key);
      assert.equal(held.get(key), b.id, `slot ${key} is not held by its booking ${b.bookingId}`);
    })
  );
};

describe('payment confirmation', () => {
  test('50 guests pay for the same slot at once: one is confirmed, the rest are due a refund', async () => {
    const h = await t.createHomestay(owner.user.id);
    const slots = [{ date: day(5), period: 'night' }];
    const bookings = await Promise.all(Array.from({ length: 50 }, () => t.pendingBooking(h, slots)));
    const results = await Promise.all(bookings.map((b) => t.webhook(t.payuFor(b))));
    assert.deepEqual(countBy(results.map((r) => r.status)), { 200: 50 });
    assert.deepEqual(countBy(results.map((r) => r.body.outcome)), { confirmed: 1, refund_due: 49 });
    await assertCalendarMatchesBookings(h.id);
  });

  test('50 guests pay for different free slots at once: every one is confirmed', async () => {
    const h = await t.createHomestay(owner.user.id);
    const bookings = await Promise.all(
      Array.from({ length: 50 }, (_, i) => t.pendingBooking(h, [{ date: day(1 + i), period: 'day' }, { date: day(1 + i), period: 'night' }]))
    );
    const results = await Promise.all(bookings.map((b) => t.webhook(t.payuFor(b))));
    assert.deepEqual(countBy(results.map((r) => (r.body && r.body.outcome) || r.status)), { confirmed: 50 });
    await assertCalendarMatchesBookings(h.id);
  });

  test('payments at 50 different homestays at once are all confirmed', async () => {
    const homestays = await Promise.all(Array.from({ length: 50 }, () => t.createHomestay(owner.user.id)));
    const bookings = await Promise.all(homestays.map((h) => t.pendingBooking(h, [{ date: day(3), period: 'day' }, { date: day(3), period: 'night' }])));
    const results = await Promise.all(bookings.map((b) => t.webhook(t.payuFor(b))));
    assert.deepEqual(countBy(results.map((r) => (r.body && r.body.outcome) || r.status)), { confirmed: 50 });
  });

  test('the same payment result arriving 10 times confirms once', async () => {
    const h = await t.createHomestay(owner.user.id);
    const b = await t.pendingBooking(h, [{ date: day(2), period: 'day' }]);
    const results = await Promise.all(Array.from({ length: 10 }, () => t.webhook(t.payuFor(b))));
    assert.deepEqual(countBy(results.map((r) => r.body.outcome)), { confirmed: 1, already: 9 });
    await b.reload();
    assert.equal(b.status, 'confirmed');
    assert.equal(b.paymentStatus, 'paid');
    assert.equal(b.payoutStatus, 'pending');
  });

  test('a success after a failure still confirms; a failure after a success changes nothing', async () => {
    const h = await t.createHomestay(owner.user.id);
    const b = await t.pendingBooking(h, [{ date: day(2), period: 'day' }]);
    assert.equal((await t.webhook(t.payuFor(b, { status: 'failure' }))).body.outcome, 'failed');
    assert.equal((await t.webhook(t.payuFor(b))).body.outcome, 'confirmed');
    await t.webhook(t.payuFor(b, { status: 'failure' }));
    await b.reload();
    assert.deepEqual([b.status, b.paymentStatus], ['confirmed', 'paid']);
  });

  test('paid after expiry, or with the wrong amount, is due a refund and holds no slot', async () => {
    const h = await t.createHomestay(owner.user.id);
    const expired = await t.pendingBooking(h, [{ date: day(2), period: 'day' }], { status: 'expired', paymentStatus: 'failed' });
    assert.equal((await t.webhook(t.payuFor(expired))).body.outcome, 'refund_due');
    const wrong = await t.pendingBooking(h, [{ date: day(2), period: 'night' }]);
    assert.equal((await t.webhook(t.payuFor(wrong, { amount: '1.00' }))).body.outcome, 'refund_due');
    assert.equal((await slotsOf(h.id)).filter((s) => s.status === 'booked').length, 0);
  });

  test('an unsigned or altered result is refused', async () => {
    const h = await t.createHomestay(owner.user.id);
    const b = await t.pendingBooking(h, [{ date: day(2), period: 'day' }]);
    assert.equal((await t.webhook({ ...t.payuFor(b, { status: 'failure' }), status: 'success' })).status, 401);
    await b.reload();
    assert.equal(b.status, 'pending_payment');
  });

  test('a database deadlock is not mistaken for a taken slot', async () => {
    const { isSlotConflict } = require('../src/services/paymentService');
    assert.equal(isSlotConflict({ parent: { code: 'ER_LOCK_DEADLOCK' } }), false);
    assert.equal(isSlotConflict({ parent: { code: 'ER_LOCK_WAIT_TIMEOUT' } }), false);
    assert.equal(isSlotConflict({ statusCode: 409 }), true);
  });
});

describe('owner calendar and offline bookings', () => {
  test('owner blocking a date while a guest pays for it never leaves a booking without its slot', async () => {
    const h = await t.createHomestay(owner.user.id);
    for (let i = 0; i < 25; i += 1) {
      const slot = { date: day(1 + i), period: 'night' };
      const b = await t.pendingBooking(h, [slot]);
      const calls = [
        () => t.webhook(t.payuFor(b)),
        () => t.request('PATCH', `/api/owner/homestays/${h.id}/calendar`, { token: owner.token, body: { ...slot, status: i % 2 ? 'closed' : 'available' } }),
      ];
      const [pay, edit] = await Promise.all((i % 3 ? calls : calls.reverse()).map((f) => f())).then((r) => (i % 3 ? r : r.reverse()));
      assert.equal(pay.status, 200);
      assert.ok([200, 409].includes(edit.status), `calendar edit returned ${edit.status}`);
    }
    await assertCalendarMatchesBookings(h.id);
  });

  test('a payment landing in the middle of a calendar edit is never overwritten', async () => {
    const slotService = require('../src/services/slotService');
    const h = await t.createHomestay(owner.user.id);
    const slot = { date: day(3), period: 'day' };
    const b = await t.pendingBooking(h, [slot]);
    // Start the payment right after the edit has looked at the slot.
    const original = slotService.getUnit;
    let payment;
    slotService.getUnit = async (...args) => {
      const unit = await original(...args);
      if (!payment) {
        payment = t.webhook(t.payuFor(b));
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      return unit;
    };
    try {
      await t.request('PATCH', `/api/owner/homestays/${h.id}/calendar`, { token: owner.token, body: { ...slot, status: 'closed' } });
    } finally {
      slotService.getUnit = original;
    }
    // Either the owner closed it first (refund due) or the guest holds it.
    const { outcome } = (await payment).body;
    const [row] = await slotsOf(h.id);
    assert.deepEqual([outcome, row.status], ['refund_due', 'closed']);
    await assertCalendarMatchesBookings(h.id);
  });

  test('offline bookings and online payments for one slot at once: only one wins, no server errors', async () => {
    const h = await t.createHomestay(owner.user.id);
    const slots = [{ date: day(4), period: 'day' }];
    const online = await Promise.all(Array.from({ length: 10 }, () => t.pendingBooking(h, slots)));
    const offlineBody = { slots, guestName: 'Walk in', contactPhone: '9000000001', guestCount: 2, totalAmount: 1000, advanceAmount: 0, channel: 'walk_in' };
    const [pay, off] = await Promise.all([
      Promise.all(online.map((b) => t.webhook(t.payuFor(b)))),
      Promise.all(Array.from({ length: 10 }, () => t.request('POST', `/api/owner/homestays/${h.id}/offline-bookings`, { token: owner.token, body: offlineBody }))),
    ]);
    assert.ok(off.every((r) => [201, 409].includes(r.status)), JSON.stringify(countBy(off.map((r) => r.status))));
    const wins = pay.filter((r) => r.body.outcome === 'confirmed').length + off.filter((r) => r.status === 201).length;
    assert.equal(wins, 1);
    await assertCalendarMatchesBookings(h.id);
  });

  test('offline bookings for different dates at once are all saved', async () => {
    const h = await t.createHomestay(owner.user.id);
    const res = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        t.request('POST', `/api/owner/homestays/${h.id}/offline-bookings`, {
          token: owner.token,
          body: { slots: [{ date: day(1 + i), period: 'night' }], guestName: 'G', contactPhone: '9000000001', guestCount: 1, totalAmount: 1000, channel: 'phone' },
        })
      )
    );
    assert.deepEqual(countBy(res.map((r) => r.status)), { 201: 30 });
  });

  test('an online booking cannot be reopened from the calendar; an offline one is cancelled by it', async () => {
    const h = await t.createHomestay(owner.user.id);
    const slot = { date: day(6), period: 'day' };
    const b = await t.pendingBooking(h, [slot]);
    await t.webhook(t.payuFor(b));
    const edit = (body) => t.request('PATCH', `/api/owner/homestays/${h.id}/calendar`, { token: owner.token, body });
    assert.equal((await edit({ ...slot, status: 'available' })).status, 409);

    const night = { date: day(6), period: 'night' };
    const off = await t.request('POST', `/api/owner/homestays/${h.id}/offline-bookings`, {
      token: owner.token,
      body: { slots: [night], guestName: 'G', contactPhone: '9000000001', guestCount: 1, totalAmount: 1000, channel: 'phone' },
    });
    assert.equal((await edit({ ...night, status: 'available' })).status, 200);
    assert.equal((await t.Booking.findByPk(off.body.data.booking._id)).status, 'cancelled');
  });

  test('an owner cannot touch another owner\'s calendar', async () => {
    const other = await t.createOwner();
    const h = await t.createHomestay(owner.user.id);
    const r = await t.request('PATCH', `/api/owner/homestays/${h.id}/calendar`, { token: other.token, body: { date: day(1), period: 'day', status: 'closed' } });
    assert.equal(r.status, 403);
  });
});

describe('cancel and check-in', () => {
  test('cancelling and checking in at the same moment: exactly one happens', async () => {
    const guest = await t.createUser();
    const h = await t.createHomestay(owner.user.id);
    for (let i = 0; i < 15; i += 1) {
      const b = await t.pendingBooking(h, [{ date: day(0), period: 'night' }], { guestId: guest.user.id });
      assert.equal((await t.webhook(t.payuFor(b))).body.outcome, 'confirmed');
      const [cancel, checkIn] = await Promise.all([
        t.request('PATCH', `/api/bookings/${b.bookingId}/cancel`, { token: guest.token }),
        t.request('POST', `/api/owner/bookings/${b.bookingId}/check-in`, { token: owner.token }),
      ]);
      const ok = [cancel.status, checkIn.status].filter((s) => s === 200).length;
      assert.equal(ok, 1, `cancel ${cancel.status}, check-in ${checkIn.status}`);
      await b.reload();
      assert.equal(b.status, cancel.status === 200 ? 'cancelled' : 'completed');
      // Free the slot for the next round.
      await t.Slot.destroy({ where: { homestayId: h.id } });
    }
  });

  test('a stay whose date has passed cannot be cancelled', async () => {
    const guest = await t.createUser();
    const h = await t.createHomestay(owner.user.id);
    const b = await t.pendingBooking(h, [{ date: day(-1), period: 'day' }], { guestId: guest.user.id, status: 'confirmed', paymentStatus: 'paid' });
    assert.equal((await t.request('PATCH', `/api/bookings/${b.bookingId}/cancel`, { token: guest.token })).status, 409);
  });

  test('cancelling frees the slot, and only the guest who booked can cancel', async () => {
    const guest = await t.createUser();
    const stranger = await t.createUser();
    const h = await t.createHomestay(owner.user.id);
    const b = await t.pendingBooking(h, [{ date: day(3), period: 'day' }], { guestId: guest.user.id });
    await t.webhook(t.payuFor(b));
    assert.equal((await t.request('PATCH', `/api/bookings/${b.bookingId}/cancel`, { token: stranger.token })).status, 403);
    assert.equal((await t.request('PATCH', `/api/bookings/${b.bookingId}/cancel`, { token: guest.token })).status, 200);
    const [slot] = await slotsOf(h.id);
    assert.deepEqual([slot.status, slot.bookingId], ['available', null]);
  });
});

describe('checkout', () => {
  const checkout = (h, slots, extra = {}) =>
    t.request('POST', '/api/bookings/initiate', { body: { homestayId: h.id, slots, guestCount: 2, guestName: 'Asha', contactPhone: '9000000002', ...extra } });

  test('prices the booking on the server and signs it for PayU', async () => {
    const h = await t.createHomestay(owner.user.id);
    const r = await checkout(h, [{ date: day(1), period: 'day' }], { totalAmount: 1 });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.booking.totalAmount, 2000);
    assert.match(r.body.data.payuParams.hash, /^[0-9a-f]{128}$/);
  });

  test('refuses past dates, impossible dates, too many guests and hidden homestays', async () => {
    const h = await t.createHomestay(owner.user.id);
    assert.equal((await checkout(h, [{ date: day(-1), period: 'day' }])).status, 400);
    const year = Number(day(0).slice(0, 4)) + (day(0).slice(5) > '02-28' ? 1 : 0);
    assert.equal((await checkout(h, [{ date: `${year}-02-31`, period: 'day' }])).status, 400);
    assert.equal((await checkout(h, [{ date: day(1), period: 'day' }], { guestCount: 7 })).status, 400);
    const inactive = await t.createHomestay(owner.user.id, { status: 'inactive' });
    assert.equal((await checkout(inactive, [{ date: day(1), period: 'day' }])).status, 404);
    assert.equal((await t.request('GET', `/api/homestays/${inactive.id}`)).status, 404);
    assert.equal((await t.request('GET', `/api/homestays/${inactive.id}/availability?from=${day(0)}&to=${day(3)}`)).status, 404);
  });

  test('refuses a slot that is already booked', async () => {
    const h = await t.createHomestay(owner.user.id);
    const slots = [{ date: day(1), period: 'day' }];
    await t.webhook(t.payuFor(await t.pendingBooking(h, slots)));
    assert.equal((await checkout(h, slots)).status, 409);
  });

  test('a booking is private to its guest and whoever holds its access link', async () => {
    const guest = await t.createUser();
    const other = await t.createUser();
    const h = await t.createHomestay(owner.user.id);
    const b = await t.pendingBooking(h, [{ date: day(9), period: 'day' }], { guestId: guest.user.id });
    const get = (q, token) => t.request('GET', `/api/bookings/${b.bookingId}${q}`, { token });
    assert.equal((await get('')).status, 403);
    assert.equal((await get('', other.token)).status, 403);
    assert.equal((await get('', guest.token)).status, 200);
    assert.equal((await get(`?access=${b.accessToken}`)).status, 200);
  });

  test('more than 1,000 checkouts in one day all get a booking ID', async () => {
    const h = await t.createHomestay(owner.user.id);
    let made = 0;
    for (let i = 0; i < 75; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.all(Array.from({ length: 20 }, () => t.pendingBooking(h, [{ date: day(10), period: 'day' }]).then(() => { made += 1; })));
    }
    assert.equal(made, 1500);
    const ids = await t.Booking.findAll({ where: { homestayId: h.id }, attributes: ['bookingId'], raw: true });
    assert.equal(new Set(ids.map((x) => x.bookingId)).size, 1500);
  });
});
