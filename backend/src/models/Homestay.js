const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, ref } = require('./serialize');

const money = () => ({
  type: DataTypes.DECIMAL(10, 2),
  allowNull: false,
  defaultValue: 0,
  validate: { min: 0 },
});

class Homestay extends Model {
  toJSON() {
    const v = this.get();
    const hasLocation = v.lat !== undefined || v.lng !== undefined;
    return compact({
      _id: v.id,
      id: v.id,
      owner: ref(v.owner, v.ownerId),
      title: v.title,
      description: v.description,
      address: v.address,
      location: hasLocation ? { lat: v.lat, lng: v.lng } : undefined,
      rooms: v.rooms,
      maxGuests: v.maxGuests,
      dayPrice: v.dayPrice,
      nightPrice: v.nightPrice,
      amenities: v.amenities,
      kitchenCharge: v.kitchenCharge,
      boatPickupCharge: v.boatPickupCharge,
      coverImage: v.coverImage,
      images: v.images,
      contactName: v.contactName,
      contactPhone: v.contactPhone,
      status: v.status,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }

  // Guest-facing view: the exact pin when both coordinates are set (the
  // guest Explore Map and detail page show the real spot), otherwise no
  // location at all. Owners and admins keep using toJSON().
  toPublicJSON() {
    const json = this.toJSON();
    const { lat, lng } = json.location || {};
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      json.location = { lat, lng };
    } else {
      delete json.location;
    }
    return json;
  }
}

Homestay.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    ownerId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    // Step 1 - Basic Information
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },

    // Step 2 - Location
    address: { type: DataTypes.STRING(500), allowNull: false },
    lat: { type: DataTypes.DOUBLE, allowNull: true },
    lng: { type: DataTypes.DOUBLE, allowNull: true },

    // Step 3 - Capacity & Pricing
    rooms: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
    maxGuests: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
    dayPrice: money(),
    nightPrice: money(),

    // Step 4 - Amenities (predefined list only, validated in the controller)
    amenities: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },

    // Step 5 - Additional Charges (optional)
    kitchenCharge: money(),
    boatPickupCharge: money(),

    // Step 6 - Photos. { url, publicId } and [{ url, publicId }, ...]
    coverImage: { type: DataTypes.JSON, allowNull: false },
    images: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
      validate: {
        galleryCount(value) {
          if (!Array.isArray(value) || value.length < 5 || value.length > 20) {
            throw new Error('Gallery must contain between 5 and 20 photos.');
          }
        },
      },
    },

    // Step 7 - Contact Details
    contactName: { type: DataTypes.STRING(120), allowNull: false },
    contactPhone: { type: DataTypes.STRING(20), allowNull: false },

    // Only 'active' homestays show on the guest site.
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      allowNull: false,
      defaultValue: 'active',
    },
  },
  {
    sequelize,
    modelName: 'Homestay',
    tableName: 'homestays',
    indexes: [{ fields: ['owner_id'] }, { fields: ['status', 'created_at'] }],
  }
);

module.exports = Homestay;
