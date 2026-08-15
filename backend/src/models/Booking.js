const mongoose = require('mongoose');

const ADVANCE_PER_SLOT = 500;

// Each entry is one (date, period) unit. A guest booking "Both Day and Night"
// for a date simply produces two entries for that date - this keeps pricing
// (₹500/slot) and slot-locking logic uniform instead of a special case.
const bookedSlotSchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // 'YYYY-MM-DD'
    period: { type: String, enum: ['day', 'night'], required: true },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      required: true,
      unique: true,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    homestay: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Homestay',
      required: true,
      index: true,
    },
    slots: {
      type: [bookedSlotSchema],
      required: true,
      validate: (v) => Array.isArray(v) && v.length > 0,
    },
    guestCount: {
      type: Number,
      required: true,
      min: 1,
    },
    advanceAmount: {
      type: Number,
      required: true,
    },
    payment: {
      razorpayOrderId: { type: String },
      razorpayPaymentId: { type: String },
      razorpaySignature: { type: String },
      status: {
        type: String,
        enum: ['pending', 'paid', 'failed', 'refunded'],
        default: 'pending',
      },
    },
    // 'confirmed' immediately on successful payment (no owner approval step).
    // 'completed' once the last booked date/period has passed (moves it to
    // history). 'cancelled' if the guest or admin cancels it.
    status: {
      type: String,
      enum: ['pending_payment', 'confirmed', 'completed', 'cancelled'],
      default: 'pending_payment',
    },
    contactPhone: { type: String, required: true },
  },
  { timestamps: true }
);

bookingSchema.statics.ADVANCE_PER_SLOT = ADVANCE_PER_SLOT;

module.exports = mongoose.model('Booking', bookingSchema);
