// Loads every model and wires up associations (foreign keys).
// Always import models from here so associations exist before queries run.
const { sequelize } = require('../config/db');
const User = require('./User');
const Homestay = require('./Homestay');
const HomestaySlug = require('./HomestaySlug');
const Booking = require('./Booking');
const BookingSlot = require('./BookingSlot');
const Slot = require('./Slot');
const Favorite = require('./Favorite');
const Notification = require('./Notification');
const PartnerApplication = require('./PartnerApplication');
const Setting = require('./Setting');
const { Coupon, CouponHomestay } = require('./Coupon');
const Banner = require('./Banner');
const OwnerSubscription = require('./OwnerSubscription');
const HomestayDiscount = require('./HomestayDiscount');
const { PlatformDiscount, PlatformDiscountHomestay, BookingPlatformDiscount } = require('./PlatformDiscount');
const PushSubscription = require('./PushSubscription');

// Homestay → owner
Homestay.belongsTo(User, { as: 'owner', foreignKey: 'ownerId', onDelete: 'RESTRICT' });
User.hasMany(Homestay, { as: 'homestays', foreignKey: 'ownerId' });

// Homestay → every web address it has had
HomestaySlug.belongsTo(Homestay, { as: 'homestay', foreignKey: 'homestayId', onDelete: 'CASCADE' });

// Homestay → owner discounts (separate Day/Night prices on a schedule)
HomestayDiscount.belongsTo(Homestay, { as: 'homestay', foreignKey: 'homestayId', onDelete: 'CASCADE' });
Homestay.hasMany(HomestayDiscount, { as: 'discounts', foreignKey: 'homestayId' });

// Admin discounts (Phumsang offers): all homestays or selected ones, and the
// bookings they priced (for the "first N bookings per homestay" limit).
PlatformDiscount.belongsToMany(Homestay, {
  as: 'homestays',
  through: PlatformDiscountHomestay,
  foreignKey: 'platformDiscountId',
  otherKey: 'homestayId',
});
PlatformDiscount.belongsTo(User, { as: 'createdBy', foreignKey: { name: 'createdById', allowNull: true }, onDelete: 'SET NULL' });
BookingPlatformDiscount.belongsTo(PlatformDiscount, { as: 'discount', foreignKey: 'platformDiscountId', onDelete: 'CASCADE' });
BookingPlatformDiscount.belongsTo(Booking, { as: 'booking', foreignKey: 'bookingId', onDelete: 'CASCADE' });
BookingPlatformDiscount.belongsTo(Homestay, { as: 'homestay', foreignKey: 'homestayId', onDelete: 'CASCADE' });
PlatformDiscount.hasMany(BookingPlatformDiscount, { as: 'usages', foreignKey: 'platformDiscountId' });

// Booking → guest (nullable for bookings made without an account), homestay
Booking.belongsTo(User, { as: 'guest', foreignKey: { name: 'guestId', allowNull: true }, onDelete: 'SET NULL' });
Booking.belongsTo(Homestay, { as: 'homestay', foreignKey: 'homestayId', onDelete: 'RESTRICT' });
Homestay.hasMany(Booking, { as: 'bookings', foreignKey: 'homestayId' });

// Booking → slots it covers
Booking.hasMany(BookingSlot, { as: 'slots', foreignKey: 'bookingId', onDelete: 'CASCADE' });
BookingSlot.belongsTo(Booking, { as: 'booking', foreignKey: 'bookingId' });

// Calendar availability
Slot.belongsTo(Homestay, { as: 'homestay', foreignKey: 'homestayId', onDelete: 'CASCADE' });
Slot.belongsTo(Booking, { as: 'booking', foreignKey: { name: 'bookingId', allowNull: true }, onDelete: 'SET NULL' });

// Favorites
Favorite.belongsTo(User, { as: 'guest', foreignKey: 'guestId', onDelete: 'CASCADE' });
Favorite.belongsTo(Homestay, { as: 'homestay', foreignKey: 'homestayId', onDelete: 'CASCADE' });

// Notifications
Notification.belongsTo(User, { as: 'recipient', foreignKey: 'recipientId', onDelete: 'CASCADE' });

// Web Push devices (removed with their user)
PushSubscription.belongsTo(User, { as: 'user', foreignKey: 'userId', onDelete: 'CASCADE' });
User.hasMany(PushSubscription, { as: 'pushSubscriptions', foreignKey: 'userId' });

// Partner applications
PartnerApplication.belongsTo(User, {
  as: 'applicant',
  foreignKey: { name: 'applicantId', allowNull: true },
  onDelete: 'SET NULL',
});
PartnerApplication.belongsTo(User, {
  as: 'reviewedBy',
  foreignKey: { name: 'reviewedById', allowNull: true },
  onDelete: 'SET NULL',
});

PartnerApplication.belongsTo(User, {
  as: 'ownerUser',
  foreignKey: { name: 'ownerUserId', allowNull: true },
  onDelete: 'SET NULL',
});

// Coupons (optionally limited to selected homestays) and their bookings
Coupon.belongsToMany(Homestay, {
  as: 'homestays',
  through: CouponHomestay,
  foreignKey: 'couponId',
  otherKey: 'homestayId',
});
Booking.belongsTo(Coupon, { as: 'couponRecord', foreignKey: { name: 'couponId', allowNull: true }, onDelete: 'SET NULL' });

// Banners can point at a homestay and/or a coupon
Banner.belongsTo(Homestay, { as: 'homestay', foreignKey: { name: 'homestayId', allowNull: true }, onDelete: 'SET NULL' });
Banner.belongsTo(Coupon, { as: 'coupon', foreignKey: { name: 'couponId', allowNull: true }, onDelete: 'SET NULL' });

// Owner Pro subscriptions
OwnerSubscription.belongsTo(User, { as: 'owner', foreignKey: 'ownerId', onDelete: 'CASCADE' });
OwnerSubscription.belongsTo(User, {
  as: 'createdByUser',
  foreignKey: { name: 'createdById', allowNull: true },
  onDelete: 'SET NULL',
});
User.hasMany(OwnerSubscription, { as: 'subscriptions', foreignKey: 'ownerId' });

module.exports = {
  sequelize,
  User,
  Homestay,
  HomestaySlug,
  Booking,
  BookingSlot,
  Slot,
  Favorite,
  Notification,
  PartnerApplication,
  Setting,
  Coupon,
  CouponHomestay,
  Banner,
  OwnerSubscription,
  HomestayDiscount,
  PlatformDiscount,
  PlatformDiscountHomestay,
  BookingPlatformDiscount,
  PushSubscription,
};