const mongoose = require('mongoose');
const { AMENITIES } = require('../constants/amenities');

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { _id: false }
);

const homestaySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // Step 1 - Basic Information
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },

    // Step 2 - Location
    address: {
      type: String,
      required: true,
    },
    location: {
      lat: { type: Number, },
      lng: { type: Number, },
    },

    // Step 3 - Capacity & Pricing
    rooms: {
      type: Number,
      required: true,
      min: 1,
    },
    maxGuests: {
      type: Number,
      required: true,
      min: 1,
    },
    dayPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    nightPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    // Step 4 - Amenities (predefined checkbox list only, stored as an array)
    amenities: {
      type: [{ type: String, enum: AMENITIES }],
      default: [],
    },

    // Step 5 - Additional Charges (optional)
    kitchenCharge: {
      type: Number,
      min: 0,
      default: 0,
    },
    boatPickupCharge: {
      type: Number,
      min: 0,
      default: 0,
    },

    // Step 6 - Photos (cover photo stored separately from the gallery)
    coverImage: {
      type: imageSchema,
      required: true,
    },
    images: {
      type: [imageSchema],
      validate: {
        validator: (arr) => arr.length >= 5 && arr.length <= 20,
        message: 'Gallery must contain between 5 and 20 photos.',
      },
    },

    // Step 7 - Contact Details (hidden from guests until booking confirmation)
    contactName: {
      type: String,
      required: true,
      trim: true,
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },

    // Admin/owner controlled visibility. Only 'active' homestays show on the
    // guest site search/listing.
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true }
);

homestaySchema.index({ title: 'text', address: 'text' });

module.exports = mongoose.model('Homestay', homestaySchema);