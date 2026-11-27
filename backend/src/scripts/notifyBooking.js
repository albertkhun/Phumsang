// Usage: node src/scripts/notifyBooking.js <bookingId>
// Creates the admin "booking confirmed" notification for an already-confirmed booking
// that missed it. Safe to re-run: duplicates are blocked by the notification's dedupeKey.
// Note: it saves the notification but can't push a live socket event (separate process);
// the admin panel picks it up on its next refresh (focus / 60 s).
require('dotenv').config();
const { connectDB, sequelize } = require('../config/db');
const { Booking } = require('../models');
const { include } = require('../services/bookingService');
const { notifyBookingConfirmed } = require('../services/notificationService');

const run = async () => {
  const bookingId = process.argv[2];
  if (!bookingId) {
    console.error('Usage: node src/scripts/notifyBooking.js <bookingId>');
    process.exit(1);
  }
  await connectDB();
  const booking = await Booking.findOne({
    where: { bookingId },
    include: [include.slots, include.homestay(['id', 'title', 'dayPrice', 'nightPrice'])],
  });
  if (!booking) throw new Error(`Booking ${bookingId} not found`);
  if (booking.status !== 'confirmed') throw new Error(`Booking is ${booking.status}, not confirmed`);
  const created = await notifyBookingConfirmed(booking);
  console.log(created.length ? `Created ${created.length} notification(s).` : 'Already notified (nothing to do).');
  await sequelize.close();
};

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
