const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { useTestEnv } = require('./helpers/env');

useTestEnv('phumsang_catalog_test');
const { startApp, day } = require('./helpers/app');

let t;
let owner;
before(async () => {
  t = await startApp();
  owner = await t.createOwner();
});
after(() => t.stop());
beforeEach(() => t.Homestay.update({ status: 'inactive' }, { where: {} }));

const list = async (q = '') => (await t.request('GET', `/api/homestays?limit=50${q}`)).body.data;
const titles = async (q) => (await list(q)).homestays.map((h) => h.title).sort();
const block = (h, date, ...periods) => t.Slot.bulkCreate(periods.map((period) => ({ homestayId: h.id, date, period, status: 'booked', manuallyBooked: true })));

test('searching by date lists only homestays that are free', async () => {
  const mk = (title) => t.createHomestay(owner.user.id, { title });
  const [, dayTaken, nightTaken, full] = [await mk('Free'), await mk('Day taken'), await mk('Night taken'), await mk('Full')];
  const date = day(7);
  await block(dayTaken, date, 'day');
  await block(nightTaken, date, 'night');
  await block(full, date, 'day', 'night');

  assert.deepEqual(await titles(`&date=${date}`), ['Day taken', 'Free', 'Night taken']);
  assert.deepEqual(await titles(`&date=${date}&types=day`), ['Free', 'Night taken']);
  assert.deepEqual(await titles(`&date=${date}&types=night`), ['Day taken', 'Free']);
  assert.deepEqual(await titles(`&date=${date}&types=day,night`), ['Free']);
  assert.deepEqual(await titles(`&date=${day(8)}`), ['Day taken', 'Free', 'Full', 'Night taken']);
  assert.deepEqual(await titles(`&date=${day(-1)}`), []);
  assert.equal((await t.request('GET', '/api/homestays?date=2026-02-31')).status, 400);
});

test('search matches any word in the title or address, whatever the case or accents', async () => {
  await t.createHomestay(owner.user.id, { title: 'Café Lakeside', address: 'Karang' });
  await t.createHomestay(owner.user.id, { title: 'Blue Hut', address: 'Thanga' });
  assert.deepEqual(await titles('&search=cafe'), ['Café Lakeside']);
  assert.deepEqual(await titles('&search=THANGA'), ['Blue Hut']);
  assert.deepEqual(await titles('&search=karang%20thanga'), ['Blue Hut', 'Café Lakeside']);
  assert.deepEqual(await titles('&search=100%25'), []);
});

test('paging reaches every homestay once, Pro owners first', async () => {
  const basic = await t.createOwner({ plan: 'basic', planEndsAt: null });
  await t.createHomestay(basic.user.id, { title: 'Basic one' });
  for (let i = 0; i < 24; i += 1) await t.createHomestay(owner.user.id);
  const seen = [];
  for (let page = 1; page <= 3; page += 1) {
    const { homestays, pagination } = (await t.request('GET', `/api/homestays?limit=10&page=${page}`)).body.data;
    assert.equal(pagination.total, 25);
    seen.push(...homestays);
  }
  assert.equal(new Set(seen.map((h) => h.id)).size, 25);
  assert.equal(seen[24].title, 'Basic one');
  assert.equal(seen[0].isPro, true);
  assert.equal(seen[0].plan, undefined);
});

test('changes show at once: price edits, discounts, switching off, plan changes', async () => {
  const mine = await t.createOwner();
  const h = await t.createHomestay(mine.user.id, { title: 'Live' });
  const card = async () => (await list()).homestays.find((x) => x.id === h.id);
  const page = () => t.request('GET', `/api/homestays/${h.id}`).then((r) => r.body.data);
  assert.equal((await card()).dayPrice, 1000);
  assert.equal((await page()).dayPrice, 1000);

  await h.update({ dayPrice: 1100 });
  assert.equal((await card()).dayPrice, 1100);
  assert.equal((await page()).dayPrice, 1100);

  const far = day(200);
  const r = await t.request('POST', `/api/owner/homestays/${h.id}/discounts`, { token: mine.token, body: { name: 'Sale', dayPrice: 800, scheduleType: 'dates', dates: [day(3), far] } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual((await card()).offer.day, { price: 800, originalPrice: 1100, percentOff: 27, date: day(3) });
  // The page shows the discounted price for any date checkout would charge it.
  assert.equal((await page()).discountPrices[far].day.price, 800);
  const quote = await t.request('POST', '/api/bookings/initiate', { body: { homestayId: h.id, slots: [{ date: far, period: 'day' }], guestCount: 1, guestName: 'A', contactPhone: '9000000002' } });
  assert.equal(quote.body.data.booking.totalAmount, 800);

  await mine.user.update({ plan: 'basic' });
  assert.equal((await card()).isPro, false);
  await h.update({ status: 'inactive' });
  assert.equal(await card(), undefined);
  assert.equal((await t.request('GET', `/api/homestays/${h.id}`)).status, 404);
});

test('random picks are different homestays from the list', async () => {
  for (let i = 0; i < 10; i += 1) await t.createHomestay(owner.user.id);
  const { homestays } = (await t.request('GET', '/api/homestays?limit=6&sort=random')).body.data;
  assert.equal(new Set(homestays.map((h) => h.id)).size, 6);
});

test('the map has every pinned homestay and no private details', async () => {
  await t.createHomestay(owner.user.id, { title: 'Pinned', lat: 24.5, lng: 93.8 });
  await t.createHomestay(owner.user.id, { title: 'No pin' });
  const { homestays } = (await t.request('GET', '/api/homestays/map')).body.data;
  assert.deepEqual(homestays.map((h) => h.title), ['Pinned']);
  assert.deepEqual(homestays[0].location, { lat: 24.5, lng: 93.8 });
  assert.equal(homestays[0].contactPhone, undefined);
});
