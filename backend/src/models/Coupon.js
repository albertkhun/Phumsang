const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, plain } = require('./serialize');

// Promotional discount codes, created by admins and applied at checkout.
// The discount always comes off the balance the guest pays at the homestay
// (never the online advance). `fundedBy` decides who bears it in the owner
// payout: 'platform' (Phumsang) or 'owner'. (The old 'plan' option is gone;
// existing rows are moved to 'owner' at startup by subscriptionService.)
class Coupon extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      id: v.id,
      code: v.code,
      description: v.description,
      discountType: v.discountType,
      value: v.value,
      maxDiscount: v.maxDiscount,
      minBookingAmount: v.minBookingAmount,
      stayType: v.stayType,
      appliesToAll: v.appliesToAll,
      homestays: v.homestays ? v.homestays.map(plain).map((h) => ({ _id: h._id, title: h.title })) : undefined,
      startsAt: v.startsAt,
      endsAt: v.endsAt,
      totalUsageLimit: v.totalUsageLimit,
      perCustomerLimit: v.perCustomerLimit,
      firstBookingsPerHomestay: v.firstBookingsPerHomestay,
      fundedBy: v.fundedBy,
      isActive: v.isActive,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

Coupon.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    code: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
      set(value) {
        this.setDataValue('code', String(value || '').trim().toUpperCase());
      },
    },
    description: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
    discountType: { type: DataTypes.ENUM('fixed', 'percent', 'per_person'), allowNull: false },
    // ₹ off the booking for fixed, % for percent, ₹ off each guest's price
    // per day / night slot for per_person.
    value: { type: DataTypes.DECIMAL(10, 2), allowNull: false, validate: { min: 0 } },
    // Cap for percentage coupons (null = no cap).
    maxDiscount: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
    // Booking total must be at least this much.
    minBookingAmount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    // Which slots it discounts. A booking without one can't use the coupon.
    stayType: { type: DataTypes.ENUM('all', 'day', 'night'), allowNull: false, defaultValue: 'all' },
    // false → only the homestays linked in coupon_homestays.
    appliesToAll: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    startsAt: { type: DataTypes.DATE, allowNull: true },
    endsAt: { type: DataTypes.DATE, allowNull: true },
    // null = unlimited.
    totalUsageLimit: { type: DataTypes.INTEGER, allowNull: true },
    perCustomerLimit: { type: DataTypes.INTEGER, allowNull: true },
    // Only valid for a homestay's first N confirmed online bookings
    // (e.g. the launch offer: first 3 bookings ₹200 off). null = no limit.
    firstBookingsPerHomestay: { type: DataTypes.INTEGER, allowNull: true },
    fundedBy: { type: DataTypes.ENUM('platform', 'owner'), allowNull: false, defaultValue: 'platform' },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { sequelize, modelName: 'Coupon', tableName: 'coupons' }
);

// Join table for coupons limited to specific homestays.
class CouponHomestay extends Model {}
CouponHomestay.init(
  {
    couponId: { type: DataTypes.UUID, primaryKey: true },
    homestayId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'CouponHomestay', tableName: 'coupon_homestays', timestamps: false }
);

module.exports = { Coupon, CouponHomestay };
