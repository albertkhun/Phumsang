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
      slug: v.slug,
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
      // Its own check-in / check-out times; null = the common ones.
      stayTimes: v.stayTimes,
      status: v.status,
      pausedForPlan: v.pausedForPlan,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }

  // Guest-facing view: the exact pin when both coordinates are set (the
  // guest Explore Map and detail page show the real spot), otherwise no
  // location at all. Owners and admins keep using toJSON().
  //
  // isPro: the owner is on the Pro plan (Pro badge), when the owner was
  // included with its plan. The plan itself and pausedForPlan stay internal.
  toPublicJSON() {
    const json = this.toJSON();
    const { lat, lng } = json.location || {};
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      json.location = { lat, lng };
    } else {
      delete json.location;
    }
    const owner = this.get('owner');
    json.isPro = !!(owner && owner.plan === 'pro');
    if (json.owner && typeof json.owner === 'object') {
      delete json.owner.plan;
      delete json.owner.planEndsAt;
      delete json.owner.planUpdatedAt;
      // Only the plan was loaded: keep the plain id, as before.
      if (!json.owner.fullName) json.owner = json.owner.id;
    }
    delete json.pausedForPlan;
    // The homestay's page adds the times that apply (publicCatalog.getPage).
    delete json.stayTimes;
    return json;
  }

  // What guests may see: switched on by the admin and not paused because the
  // owner is on Basic with more than one homestay.
  static publicWhere(extra = {}) {
    return { status: 'active', pausedForPlan: false, ...extra };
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
    // Current web address, phumsang.in/<slug>, made from the title by
    // homestaySlugService. Every address ever used is in homestay_slugs.
    slug: { type: DataTypes.STRING(100), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },

    // Step 2 - Location
    address: { type: DataTypes.STRING(500), allowNull: false },
    lat: { type: DataTypes.DOUBLE, allowNull: true },
    lng: { type: DataTypes.DOUBLE, allowNull: true },

    // Step 3 - Capacity & Pricing
    // Optional: null when the owner skips them (no guest limit is enforced).
    rooms: { type: DataTypes.INTEGER, allowNull: true, validate: { min: 1 } },
    maxGuests: { type: DataTypes.INTEGER, allowNull: true, validate: { min: 1 } },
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
          if (!Array.isArray(value) || value.length < 1 || value.length > 20) {
            throw new Error('Gallery must contain between 1 and 20 photos.');
          }
        },
      },
    },

    // Step 7 - Contact Details
    contactName: { type: DataTypes.STRING(120), allowNull: false },
    contactPhone: { type: DataTypes.STRING(20), allowNull: false },

    // This homestay's own check-in / check-out times, set by its owner or an
    // admin (see utils/stayTimes.js). null = the common times from Settings.
    stayTimes: { type: DataTypes.JSON, allowNull: true },

    // Only 'active' homestays show on the guest site.
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      allowNull: false,
      defaultValue: 'active',
    },

    // Hidden from guests because the owner is on Basic (one listed homestay)
    // and this is one of the extras. Cleared when the owner upgrades to Pro.
    // Separate from status, which stays the admin's own on/off switch.
    pausedForPlan: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    sequelize,
    modelName: 'Homestay',
    tableName: 'homestays',
    indexes: [{ fields: ['owner_id'] }, { fields: ['status', 'created_at'] }],
  }
);

module.exports = Homestay;
