const mongoose = require('mongoose');

// One document per recipient (fan-out), so read/unread state is per user.
const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipientRole: { type: String, enum: ['admin', 'owner', 'guest'], required: true },
    type: { type: String, required: true }, // e.g. 'booking.confirmed'
    title: { type: String, required: true },
    message: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} }, // snapshot payload for the UI
    entity: {
      kind: { type: String }, // e.g. 'booking'
      id: { type: String }, // e.g. bookingId
    },
    // Same event + same recipient can only exist once.
    dedupeKey: { type: String, required: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, readAt: 1 });

module.exports = mongoose.model('Notification', notificationSchema);