// Fills a fresh local database with 1,000 owners' worth of data.
//   node test/load/seed.js        (needs a local MySQL, see ../helpers/env.js)
const { useTestEnv } = require('../helpers/env');

useTestEnv('phumsang_load_test');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const OWNERS = 1000;
const HOMESTAYS = 1200;
const GUESTS = 5000;
const BOOKINGS = 50000;
const DAY = 864e5;

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const inBatches = async (model, rows, size = 2000) => {
  for (let i = 0; i < rows.length; i += size) {
    // eslint-disable-next-line no-await-in-loop
    await model.bulkCreate(rows.slice(i, i + size), { validate: false, hooks: false, logging: false });
  }
};

(async () => {
  const { DB_HOST: host, DB_PORT: port, DB_USER: user, DB_PASSWORD: password, DB_NAME: name } = process.env;
  const conn = await mysql.createConnection({ host, port: Number(port), user, password });
  await conn.query(`DROP DATABASE IF EXISTS \`${name}\``);
  await conn.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();

  const { connectDB, sequelize } = require('../../src/config/db');
  await connectDB();
  const m = require('../../src/models');
  const { todayIST, addDays } = require('../../src/utils/dates');
  const today = todayIST();
  const uuid = () => crypto.randomUUID();

  const users = [{ id: uuid(), fullName: 'Admin', email: 'admin@load.test', phone: '+919999999999', role: 'admin' }];
  const owners = Array.from({ length: OWNERS }, (_, i) => ({
    id: uuid(), fullName: `Owner ${i}`, email: `owner${i}@load.test`, phone: `+9180000${String(i).padStart(5, '0')}`,
    role: 'owner', isApprovedOwner: true, plan: i < 200 ? 'pro' : 'basic', planEndsAt: i < 200 ? new Date(Date.now() + 90 * DAY) : null,
  }));
  const guests = Array.from({ length: GUESTS }, (_, i) => ({
    id: uuid(), fullName: `Guest ${i}`, email: `guest${i}@load.test`, phone: `+9170000${String(i).padStart(5, '0')}`, role: 'guest',
  }));
  await inBatches(m.User, [...users, ...owners, ...guests]);

  const img = (i) => ({ url: `https://res.cloudinary.com/demo/image/upload/v1/homestays/photo_${i}_abcdefghijkl.jpg`, publicId: `homestays/photo_${i}_abcdefghijkl` });
  const homestays = Array.from({ length: HOMESTAYS }, (_, i) => ({
    id: uuid(), ownerId: owners[i < OWNERS ? i : i - OWNERS].id, title: `Floating Homestay ${i}`, slug: `floating-homestay-${i}`,
    description: 'A quiet floating homestay on Loktak Lake. '.repeat(30), address: pick(['Thanga', 'Karang', 'Sendra', 'Ithing', 'Moirang']) + ', Loktak',
    lat: 24.5 + Math.random() / 10, lng: 93.8 + Math.random() / 10, rooms: 3, maxGuests: 8, dayPrice: 800 + (i % 10) * 50, nightPrice: 1200 + (i % 10) * 50,
    kitchenCharge: 200, amenities: ['WiFi', 'Parking', 'Boat ride'], coverImage: img(i), images: Array.from({ length: 10 }, (_x, k) => img(i * 10 + k)),
    contactName: 'Owner', contactPhone: '8000000000', status: 'active', createdAt: new Date(Date.now() - Math.random() * 300 * DAY),
  }));
  await inBatches(m.Homestay, homestays);
  await inBatches(m.HomestaySlug, homestays.map((h) => ({ homestayId: h.id, slug: h.slug })));

  await inBatches(m.HomestayDiscount, homestays.filter((_, i) => i % 3 === 0).map((h, i) => ({
    homestayId: h.id, name: 'Weekend', dayPrice: 600, nightPrice: 1000, isActive: true,
    ...(i % 2 ? { scheduleType: 'weekly', weekdays: [0, 6] } : { scheduleType: 'range', startDate: addDays(today, 20), endDate: addDays(today, 60) }),
  })));
  const platform = await m.PlatformDiscount.bulkCreate(Array.from({ length: 6 }, (_, i) => ({
    name: `Offer ${i}`, dayPrice: 700 - i * 10, scheduleType: 'range', startDate: addDays(today, 5 + i), endDate: addDays(today, 40 + i), appliesToAll: i < 2, isActive: true,
  })));
  await inBatches(m.PlatformDiscountHomestay, platform.slice(2).flatMap((d, k) => homestays.filter((_, i) => i % 5 === k).map((h) => ({ platformDiscountId: d.id, homestayId: h.id }))));

  // A year of history and two months ahead. Live bookings hold their slot.
  const taken = new Set();
  const bookings = [];
  const bookingSlots = [];
  const slots = [];
  for (let i = 0; i < BOOKINGS; i += 1) {
    const h = pick(homestays);
    const date = addDays(today, Math.floor(Math.random() * 420) - 360);
    const period = pick(['day', 'night']);
    const key = `${h.id}|${date}|${period}`;
    const past = date < today;
    const r = Math.random();
    let status = r < 0.25 ? 'expired' : r < 0.33 ? 'cancelled' : past ? 'completed' : 'confirmed';
    if (taken.has(key) && ['completed', 'confirmed'].includes(status)) status = 'expired';
    const offline = status !== 'expired' && i % 4 === 0;
    const guest = i % 3 ? pick(guests) : null;
    const at = new Date(Math.min(new Date(`${date}T06:00:00Z`).getTime(), Date.now()) - Math.random() * 20 * DAY);
    const id = uuid();
    bookings.push({
      id, bookingId: `LOAD${String(i).padStart(8, '0')}`, guestId: offline || !guest ? null : guest.id, guestName: guest ? guest.fullName : `Caller ${i}`,
      contactPhone: guest ? guest.phone : `+9160000${String(i).padStart(5, '0')}`, homestayId: h.id, guestCount: 2, source: offline ? 'offline' : 'online', channel: offline ? 'phone' : null,
      totalAmount: 2400, advanceAmount: 500, platformFee: 60, platformFeeGst: 10.8, ownerPayoutAmount: 429.2,
      paymentStatus: offline ? 'offline' : status === 'expired' ? 'failed' : 'paid', payoutStatus: offline || status === 'expired' ? 'not_applicable' : i % 2 ? 'paid' : 'pending',
      payuTxnId: offline ? null : `PHX-L${i}`, status, confirmedAt: status === 'expired' ? null : at, accessToken: crypto.randomBytes(24).toString('hex'), createdAt: at, updatedAt: at,
    });
    bookingSlots.push({ bookingId: id, date, period });
    if (['completed', 'confirmed'].includes(status)) {
      taken.add(key);
      slots.push({ homestayId: h.id, date, period, status: 'booked', bookingId: id, manuallyBooked: offline });
    }
  }
  await inBatches(m.Booking, bookings);
  await inBatches(m.BookingSlot, bookingSlots, 5000);
  await inBatches(m.Slot, slots, 5000);

  await inBatches(m.Notification, owners.flatMap((o) => Array.from({ length: 15 }, (_, k) => ({
    recipientId: o.id, recipientRole: 'owner', type: 'booking.confirmed', title: 'New booking confirmed', message: 'A guest booked your homestay.', data: {}, dedupeKey: `seed:${o.id}:${k}`,
  }))));
  await inBatches(m.PartnerApplication, Array.from({ length: 1500 }, (_, i) => ({
    id: uuid(), fullName: `Applicant ${i}`, contactNumber: '9000000000', email: `a${i}@load.test`, homestayName: `H ${i}`, location: 'Thanga', photos: [img(i)], status: i % 3 ? 'approved' : 'pending',
  })));

  await sequelize.query('ANALYZE TABLE users, homestays, bookings, booking_slots, slots, notifications');
  console.log(`Seeded ${OWNERS} owners, ${HOMESTAYS} homestays, ${GUESTS} guests, ${BOOKINGS} bookings, ${slots.length} held slots.`);
  await sequelize.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
