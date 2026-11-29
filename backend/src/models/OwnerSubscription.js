const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, ref } = require('./serialize');

// One purchase or grant of the owner Pro plan: 1, 3, 6 or 12 months, paid
// online through PayU from the owner portal or given by an admin (paid
// offline, or free). Active rows are chained one after another, so the
// owner's Pro end date (users.plan_ends_at) is the last active row's endsAt.
class OwnerSubscription extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      id: v.id,
      owner: ref(v.owner, v.ownerId),
      plan: v.plan,
      months: v.months,
      startsAt: v.startsAt,
      endsAt: v.endsAt,
      amount: v.amount,
      gstAmount: v.gstAmount,
      discountPercent: v.discountPercent,
      source: v.source,
      status: v.status,
      payuTxnId: v.payuTxnId,
      payuMihpayid: v.payuMihpayid,
      payuMode: v.payuMode,
      paidAt: v.paidAt,
      createdBy: ref(v.createdByUser, v.createdById),
      note: v.note,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

OwnerSubscription.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    ownerId: { type: DataTypes.UUID, allowNull: false },
    plan: { type: DataTypes.ENUM('pro'), allowNull: false, defaultValue: 'pro' },
    months: { type: DataTypes.INTEGER, allowNull: false },
    // Set when the subscription becomes active.
    startsAt: { type: DataTypes.DATE, allowNull: true },
    endsAt: { type: DataTypes.DATE, allowNull: true },
    // What the owner paid, GST included (0 for a free admin grant).
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    gstAmount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    discountPercent: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
    source: { type: DataTypes.ENUM('online', 'admin'), allowNull: false },
    status: {
      type: DataTypes.ENUM('pending_payment', 'active', 'failed', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending_payment',
    },
    payuTxnId: { type: DataTypes.STRING(40), allowNull: true, unique: true },
    payuMihpayid: { type: DataTypes.STRING(64), allowNull: true },
    payuMode: { type: DataTypes.STRING(32), allowNull: true },
    paidAt: { type: DataTypes.DATE, allowNull: true },
    // Admin who granted it (admin source only).
    createdById: { type: DataTypes.UUID, allowNull: true },
    // Offline payment reference (UPI / cash) or any admin remark.
    note: { type: DataTypes.STRING(500), allowNull: false, defaultValue: '' },
  },
  {
    sequelize,
    modelName: 'OwnerSubscription',
    tableName: 'owner_subscriptions',
    indexes: [{ fields: ['owner_id', 'status'] }, { fields: ['status', 'created_at'] }],
  }
);

module.exports = OwnerSubscription;
