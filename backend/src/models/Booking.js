const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, ref, plain } = require('./serialize');
const { DEFAULT_STAY_TIMES, stayWindow } = require('../utils/stayTimes');

class Booking extends Model {
  // accessToken is deliberately never serialized.
  toJSON() {
    const v = this.get();
    const isGuestBooking = v.guestId === null;
    return compact({
      _id: v.id,
      id: v.id,
      bookingId: v.bookingId,
      // Bookings made without logging in have no user account, so expose the
      // details typed at checkout in the same shape as a populated user.
      guest: isGuestBooking
        ? { _id: null, fullName: v.guestName, phone: v.contactPhone }
        : ref(v.guest, v.guestId),
      guestName: v.guestName,
      isGuestBooking: v.guestId === undefined ? undefined : isGuestBooking,
      homestay: ref(v.homestay, v.homestayId),
      slots: v.slots ? v.slots.map(plain) : undefined,
      // { checkInDate, checkInTime, checkOutDate, checkOutTime }
      stay: v.slots && v.stayTimes !== undefined ? stayWindow(v.slots, v.stayTimes || DEFAULT_STAY_TIMES) : undefined,
      guestCount: v.guestCount,
      source: v.source,
      channel: v.channel,
      totalAmount: v.totalAmount,
      advanceAmount: v.advanceAmount,
      coupon: v.couponCode ? { code: v.couponCode, discountAmount: v.discountAmount, fundedBy: v.discountFundedBy } : undefined,
      discountAmount: v.discountAmount,
      // Kitchen use charge quoted at booking time (paid at the homestay, not
      // part of the total). null on older/offline bookings: use the
      // homestay's current charge.
      kitchen:
        v.kitchenCharge === undefined || v.kitchenCharge === null
          ? undefined
          : { charge: v.kitchenCharge, originalCharge: v.kitchenChargeOriginal },
      platformFee: v.platformFee,
      platformFeeGst: v.platformFeeGst,
      payout:
        v.payoutStatus === undefined
          ? undefined
          : {
              amount: v.ownerPayoutAmount,
              status: v.payoutStatus,
              method: v.payoutMethod,
              reference: v.payoutReference,
              paidAt: v.payoutPaidAt,
              note: v.payoutNote,
            },
      payment:
        v.paymentStatus === undefined
          ? undefined
          : {
              payuTxnId: v.payuTxnId,
              payuMihpayid: v.payuMihpayid,
              payuMode: v.payuMode,
              status: v.paymentStatus,
              refundReference: v.refundReference,
              refundedAt: v.refundedAt,
            },
      status: v.status,
      contactPhone: v.contactPhone,
      confirmedAt: v.confirmedAt,
      checkedInAt: v.checkedInAt,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

Booking.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    // Public, human-readable booking reference.
    bookingId: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
    },
    // Null when the booking was made without logging in.
    guestId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    // Name and phone captured at booking time (from the profile when logged
    // in, typed at checkout otherwise).
    guestName: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: '',
    },
    // '' = an offline booking whose owner didn't enter one.
    contactPhone: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    homestayId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    // null = not entered (offline bookings only).
    guestCount: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: { min: 1 },
    },
    // 'online'  = booked on the website and advance paid through PayU.
    // 'offline' = entered by the owner (phone / WhatsApp / walk-in).
    source: {
      type: DataTypes.ENUM('online', 'offline'),
      allowNull: false,
      defaultValue: 'online',
    },
    // Full price of the stay (advance + remaining), fixed at booking time so
    // later price edits don't change past bookings. Online: per-person price
    // × guests for every slot. Offline: as entered by the owner.
    totalAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: { min: 0 },
    },
    // Online: paid through PayU. Offline: received by the owner.
    advanceAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: { min: 0 },
    },

    // Offline bookings: how the owner received it.
    channel: {
      // null = not entered.
      type: DataTypes.ENUM('phone', 'whatsapp', 'walk_in', 'instagram', 'other'),
      allowNull: true,
    },

    // Coupon. The discount reduces the balance paid at the homestay, never
    // the advance. discountFundedBy is resolved at booking time.
    couponId: { type: DataTypes.UUID, allowNull: true },
    couponCode: { type: DataTypes.STRING(40), allowNull: true },
    discountAmount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    discountFundedBy: { type: DataTypes.ENUM('platform', 'owner'), allowNull: true },

    // Kitchen use charge the guest was quoted (owner or Phumsang discount
    // included) and the normal charge at that time. Paid at the homestay and
    // never part of totalAmount. null = not recorded (older / offline).
    kitchenCharge: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
    kitchenChargeOriginal: { type: DataTypes.DECIMAL(10, 2), allowNull: true },

    // Check-in / check-out times when the booking was made, so later changes
    // never alter a guest's ticket. null = made before times were recorded:
    // the original defaults apply.
    stayTimes: { type: DataTypes.JSON, allowNull: true },

    // Phumsang platform fee on the online advance (fee + GST on it).
    platformFee: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    platformFeeGst: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },

    // What Phumsang owes the owner for an online booking, paid manually:
    // advance − (fee + GST) + discount if Phumsang funded it.
    ownerPayoutAmount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    payoutStatus: {
      type: DataTypes.ENUM('pending', 'paid', 'not_applicable'),
      allowNull: false,
      defaultValue: 'not_applicable',
    },
    payoutMethod: { type: DataTypes.ENUM('upi', 'cash', 'bank_transfer', 'other'), allowNull: true },
    payoutReference: { type: DataTypes.STRING(120), allowNull: true },
    payoutPaidAt: { type: DataTypes.DATE, allowNull: true },
    payoutNote: { type: DataTypes.STRING(255), allowNull: true },

    // Payment (PayU). 'offline' = collected by the owner, no PayU involved.
    // 'refund_due' = PayU took the money but the booking could not be
    // confirmed (slot taken, amount mismatch, paid after expiry); an admin
    // must refund it in PayU and then record it, which sets 'refunded'.
    payuTxnId: { type: DataTypes.STRING(64), allowNull: true },
    payuMihpayid: { type: DataTypes.STRING(64), allowNull: true },
    payuMode: { type: DataTypes.STRING(32), allowNull: true },
    paymentStatus: {
      type: DataTypes.ENUM('pending', 'paid', 'failed', 'refunded', 'cancelled', 'offline', 'refund_due'),
      allowNull: false,
      defaultValue: 'pending',
    },
    // Recorded by an admin after refunding in the PayU dashboard.
    refundReference: { type: DataTypes.STRING(120), allowNull: true },
    refundedAt: { type: DataTypes.DATE, allowNull: true },

    status: {
      // 'expired' = online checkout abandoned (never paid); set by the
      // payment reconciliation job. Kept apart from 'cancelled' so it never
      // shows up in guest/owner history or reports.
      type: DataTypes.ENUM('pending_payment', 'confirmed', 'completed', 'cancelled', 'expired'),
      allowNull: false,
      defaultValue: 'pending_payment',
    },
    // When payment was verified (online) or the owner entered it (offline).
    confirmedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // When the owner checked the guest in (scanned the ticket QR or entered
    // the booking ID); checking in also completes the stay. null when the
    // stay was completed by the lifecycle job instead.
    checkedInAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    // Random secret that lets whoever made the booking view it without an
    // account (it is added to the post-payment redirect URL).
    accessToken: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'Booking',
    tableName: 'bookings',
    indexes: [
      { fields: ['guest_id'] },
      { fields: ['homestay_id', 'status'] },
      { fields: ['status'] },
      { fields: ['payu_txn_id'] },
      { fields: ['coupon_id'] },
      { fields: ['payout_status'] },
      { fields: ['source', 'status', 'created_at'] },
      // Admin lists (newest first), payments, reports and lookups by phone.
      { fields: ['created_at'] },
      { fields: ['confirmed_at'] },
      { fields: ['contact_phone'] },
    ],
  }
);

module.exports = Booking;
