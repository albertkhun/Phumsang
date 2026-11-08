// Usage: node src/scripts/notifyBooking.js <bookingId>
// Creates the admin "booking confirmed" notification for an already-confirmed booking
// that missed it. Safe to re-run: duplicates are blocked by the notification's dedupeKey.
// Note: it saves the notification but can't push a live socket event (separate process);
// the admin panel picks it up on its next refresh (focus / 60 s).
require('dotenv').config();
const mongoose = require('mongoose');
const env = require('../config/env');
const Booking = require('../models/Booking');
require('../models/Homestay');
const { notifyBookingConfirmed } = require('../services/notificationService');

const run = async () => {
  const bookingId = process.argv[2];
  if (!bookingId) {
    console.error('Usage: node src/scripts/notifyBooking.js <bookingId>');
    process.exit(1);
  }
  await mongoose.connect(env.mongoUri);
  const booking = await Booking.findOne({ bookingId }).populate('homestay');
  if (!booking) throw new Error(`Booking ${bookingId} not found`);
  if (booking.status !== 'confirmed') throw new Error(`Booking is ${booking.status}, not confirmed`);
  const created = await notifyBookingConfirmed(booking);
  console.log(created.length ? `Created ${created.length} notification(s).` : 'Already notified (nothing to do).');
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});