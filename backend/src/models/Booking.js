
const mongoose = require('mongoose');

const ADVANCE_PER_SLOT = Number(process.env.ADVANCE_PER_SLOT);

if (!Number.isFinite(ADVANCE_PER_SLOT) || ADVANCE_PER_SLOT <= 0) {
  throw new Error(
    'ADVANCE_PER_SLOT must be defined in .env and must be a positive number.'
  );
}

const bookedSlotSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
    },
    period: {
      type: String,
      enum: ['day', 'night'],
      required: true,
    },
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
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'At least one booking slot is required.',
      },
    },
    guestCount: {
      type: Number,
      required: true,
      min: 1,
    },
    advanceAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    payment: {
      payuTxnId: {
        type: String,
      },
      payuMihpayid: {
        type: String,
      },
      payuMode: {
        type: String,
      },
      razorpayOrderId: {
        type: String,
      },
      razorpayPaymentId: {
        type: String,
      },
      razorpaySignature: {
        type: String,
      },
      status: {
        type: String,
        enum: [
          'pending',
          'paid',
          'failed',
          'refunded',
          'cancelled',
        ],
        default: 'pending',
      },
    },
    status: {
      type: String,
      enum: [
        'pending_payment',
        'confirmed',
        'completed',
        'cancelled',
      ],
      default: 'pending_payment',
    },
    contactPhone: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

bookingSchema.statics.ADVANCE_PER_SLOT = ADVANCE_PER_SLOT;

module.exports = mongoose.model('Booking', bookingSchema);

