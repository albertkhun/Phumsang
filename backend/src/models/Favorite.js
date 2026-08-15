const mongoose = require('mongoose');

const favoriteSchema = new mongoose.Schema(
  {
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
  },
  { timestamps: true }
);

// A guest can only favorite a given homestay once.
favoriteSchema.index({ guest: 1, homestay: 1 }, { unique: true });

module.exports = mongoose.model('Favorite', favoriteSchema);
