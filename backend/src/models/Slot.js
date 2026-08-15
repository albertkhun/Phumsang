const mongoose = require('mongoose');

// One document per (homestay, date). Day and night are independent slots.
// status: 'available' (default, implicit), 'booked', 'closed'
// We only persist a document once a slot's status changes away from the
// implicit default, OR when a booking/manual-block needs to reference it —
// this keeps the collection small since most future dates start "available".
const slotSubSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['available', 'booked', 'closed'],
      default: 'available',
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    // true when marked booked manually by the owner (phone/WhatsApp/walk-in)
    // rather than through an in-platform paid booking.
    manuallyBooked: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const slotSchema = new mongoose.Schema(
  {
    homestay: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Homestay',
      required: true,
      index: true,
    },
    // Stored as 'YYYY-MM-DD' for simple, timezone-safe comparisons.
    date: {
      type: String,
      required: true,
    },
    day: { type: slotSubSchema, default: () => ({}) },
    night: { type: slotSubSchema, default: () => ({}) },
  },
  { timestamps: true }
);

slotSchema.index({ homestay: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Slot', slotSchema);
