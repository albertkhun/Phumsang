const Booking = require('../models/Booking');

// A booking is "ended" once every one of its slot dates is in the past.
// Runs periodically (see server.js) rather than on-demand, so guest/owner
// "history" lists stay correct even if nobody opens the app that day.
const completeEndedBookings = async () => {
  const today = new Date().toISOString().slice(0, 10);

  const candidates = await Booking.find({ status: 'confirmed' });

  const toComplete = candidates.filter((b) => b.slots.every((s) => s.date < today));

  if (toComplete.length === 0) return { updated: 0 };

  await Booking.updateMany(
    { _id: { $in: toComplete.map((b) => b._id) } },
    { $set: { status: 'completed' } }
  );

  return { updated: toComplete.length };
};

module.exports = completeEndedBookings;
