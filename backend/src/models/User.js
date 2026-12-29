const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact } = require('./serialize');

// An owner account an admin set up that the owner hasn't claimed yet: it
// has no way to sign in until they open the account link.
const isUnclaimed = (user) => !!user && !user.passwordHash && !user.googleId;

class User extends Model {
  // Never expose passwordHash or googleId.
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      id: v.id,
      fullName: v.fullName,
      email: v.email,
      phone: v.phone,
      avatarUrl: v.avatarUrl,
      role: v.role,
      isApprovedOwner: v.isApprovedOwner,
      plan: v.plan,
      planEndsAt: v.planEndsAt,
      planUpdatedAt: v.planUpdatedAt,
      isActive: v.isActive,
      claimed: v.passwordHash === undefined ? undefined : !isUnclaimed(v),
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

User.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    fullName: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: '',
    },
    // Login identifier for both email/password and Google accounts.
    // Null only for an owner account an admin created that the owner hasn't
    // claimed yet (see isUnclaimed).
    email: {
      type: DataTypes.STRING(191),
      allowNull: true,
      unique: true,
      validate: { isEmail: true },
      set(value) {
        const email = String(value || '').trim().toLowerCase();
        this.setDataValue('email', email || null);
      },
    },
    // Collected at sign-up (not verified). Google sign-ups add it right
    // after their first sign-in, so it can be null until then.
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    // Null for accounts that only sign in with Google.
    passwordHash: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    googleId: {
      type: DataTypes.STRING(64),
      allowNull: true,
      unique: true,
    },
    avatarUrl: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    // True once Google (or an admin seeding the account) has confirmed the
    // user owns this email address.
    emailVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    role: {
      type: DataTypes.ENUM('guest', 'owner', 'admin'),
      allowNull: false,
      defaultValue: 'guest',
    },
    // Set true once an owner's partner application is approved.
    isApprovedOwner: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    // Owner subscription plan, kept in sync by subscriptionService from the
    // owner_subscriptions rows (online PayU payments or admin grants). Pro
    // lasts until planEndsAt plus the grace period, then drops to Basic.
    // Pro unlocks several listed homestays, Customers, Reports, featured
    // placement and the Pro badge on the guest site.
    plan: {
      type: DataTypes.ENUM('basic', 'pro'),
      allowNull: false,
      defaultValue: 'basic',
    },
    planEndsAt: { type: DataTypes.DATE, allowNull: true },
    planUpdatedAt: { type: DataTypes.DATE, allowNull: true },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    indexes: [{ fields: ['role'] }, { fields: ['role', 'created_at'] }],
  }
);

// Drop the cached copy used by authMiddleware whenever a user row changes.
// Inside a transaction, drop it again on commit, so a read made meanwhile
// can't put the old row back.
const userCache = require('../services/userCache');

const forget = (user, options = {}) => {
  userCache.invalidate(user && user.id);
  if (options.transaction && typeof options.transaction.afterCommit === 'function') {
    options.transaction.afterCommit(() => userCache.invalidate(user && user.id));
  }
};
User.addHook('afterSave', forget);
User.addHook('afterDestroy', forget);
// Bulk writes don't say which rows changed: forget everyone.
User.addHook('afterBulkUpdate', () => userCache.clear());
User.addHook('afterBulkDestroy', () => userCache.clear());

module.exports = User;
module.exports.isUnclaimed = isUnclaimed;
