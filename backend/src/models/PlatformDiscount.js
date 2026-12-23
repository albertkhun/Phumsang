const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, plain } = require('./serialize');

// A discount an admin sets for one, several or all homestays (a "Phumsang
// offer"). Same rules as an owner discount (HomestayDiscount): Day / Night
// per-person prices and/or a kitchen use charge that replace the normal
// prices while the schedule matches. When an owner discount covers the same
// date and slot, the lowest price wins. Online bookings only.
//
// scheduleType: dates | range | weekly | always (see HomestayDiscount).
//
// bookingLimitPerHomestay: only each homestay's first N confirmed online
// bookings that got this discount (counted in booking_platform_discounts).
// null = no limit.
class PlatformDiscount extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      id: v.id,
      name: v.name,
      dayPrice: v.dayPrice === null ? null : v.dayPrice,
      nightPrice: v.nightPrice === null ? null : v.nightPrice,
      kitchenPrice: v.kitchenPrice === null ? null : v.kitchenPrice,
      scheduleType: v.scheduleType,
      dates: v.dates || [],
      startDate: v.startDate,
      endDate: v.endDate,
      weekdays: v.weekdays || [],
      appliesToAll: v.appliesToAll,
      homestays: v.homestays
        ? v.homestays.map(plain).map((h) => ({ _id: h._id, title: h.title }))
        : undefined,
      bookingLimitPerHomestay: v.bookingLimitPerHomestay,
      isActive: v.isActive,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

PlatformDiscount.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING(80), allowNull: true },
    dayPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: true, validate: { min: 0 } },
    nightPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: true, validate: { min: 0 } },
    kitchenPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: true, validate: { min: 0 } },
    scheduleType: { type: DataTypes.ENUM('dates', 'range', 'weekly', 'always'), allowNull: false },
    dates: { type: DataTypes.JSON, allowNull: true },
    startDate: { type: DataTypes.DATEONLY, allowNull: true },
    endDate: { type: DataTypes.DATEONLY, allowNull: true },
    weekdays: { type: DataTypes.JSON, allowNull: true },
    // false → only the homestays linked in platform_discount_homestays.
    appliesToAll: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    bookingLimitPerHomestay: { type: DataTypes.INTEGER, allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    createdById: { type: DataTypes.UUID, allowNull: true },
  },
  {
    sequelize,
    modelName: 'PlatformDiscount',
    tableName: 'platform_discounts',
    indexes: [{ fields: ['is_active'] }],
  }
);

// Join table for discounts limited to selected homestays.
class PlatformDiscountHomestay extends Model {}
PlatformDiscountHomestay.init(
  {
    platformDiscountId: { type: DataTypes.UUID, primaryKey: true },
    homestayId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'PlatformDiscountHomestay', tableName: 'platform_discount_homestays', timestamps: false }
);

// Which platform discounts priced a booking (a day, night or kitchen price).
// Used to count bookings against bookingLimitPerHomestay.
class BookingPlatformDiscount extends Model {}
BookingPlatformDiscount.init(
  {
    bookingId: { type: DataTypes.UUID, primaryKey: true },
    platformDiscountId: { type: DataTypes.UUID, primaryKey: true },
    homestayId: { type: DataTypes.UUID, allowNull: false },
  },
  {
    sequelize,
    modelName: 'BookingPlatformDiscount',
    tableName: 'booking_platform_discounts',
    timestamps: false,
    indexes: [{ fields: ['platform_discount_id', 'homestay_id'] }],
  }
);

module.exports = { PlatformDiscount, PlatformDiscountHomestay, BookingPlatformDiscount };
