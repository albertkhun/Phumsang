const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, ref } = require('./serialize');

class PartnerApplication extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      applicant: ref(v.applicant, v.applicantId),
      fullName: v.fullName,
      contactNumber: v.contactNumber,
      email: v.email,
      homestayName: v.homestayName,
      location: v.location,
      photos: v.photos,
      status: v.status,
      source: v.source,
      reviewedBy: v.reviewedById,
      reviewNote: v.reviewNote,
      reviewedAt: v.reviewedAt,
      owner: ref(v.ownerUser, v.ownerUserId),
      invite:
        v.inviteExpiresAt === undefined
          ? undefined
          : {
              expiresAt: v.inviteExpiresAt,
              usedAt: v.inviteUsedAt,
              emailStatus: v.inviteEmailStatus,
            },
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

PartnerApplication.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    // Set when the applicant was signed in. Applications no longer need an account.
    applicantId: { type: DataTypes.UUID, allowNull: true },
    fullName: { type: DataTypes.STRING(120), allowNull: false },
    contactNumber: { type: DataTypes.STRING(20), allowNull: false },
    email: {
      type: DataTypes.STRING(191),
      allowNull: true,
      set(value) {
        this.setDataValue('email', value ? String(value).trim().toLowerCase() : null);
      },
    },
    homestayName: { type: DataTypes.STRING(200), allowNull: false },
    location: { type: DataTypes.STRING(300), allowNull: true },
    // [{ url, publicId }]
    photos: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      allowNull: false,
      defaultValue: 'pending',
    },
    // 'website' = submitted on the guest site; 'admin' = created by an admin
    // to send an owner account link directly (already approved).
    source: {
      type: DataTypes.ENUM('website', 'admin'),
      allowNull: false,
      defaultValue: 'website',
    },
    reviewedById: { type: DataTypes.UUID, allowNull: true, defaultValue: null },
    reviewNote: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    reviewedAt: { type: DataTypes.DATE, allowNull: true },
    // Owner account-creation invite (sent after approval). Only a SHA-256
    // hash of the token is stored; the link itself is shown/sent once.
    inviteTokenHash: { type: DataTypes.STRING(64), allowNull: true, unique: true },
    inviteExpiresAt: { type: DataTypes.DATE, allowNull: true },
    inviteUsedAt: { type: DataTypes.DATE, allowNull: true },
    inviteEmailStatus: { type: DataTypes.ENUM('sent', 'failed', 'not_configured'), allowNull: true },
    // The owner account created from the invite.
    ownerUserId: { type: DataTypes.UUID, allowNull: true },
  },
  {
    sequelize,
    modelName: 'PartnerApplication',
    tableName: 'partner_applications',
    indexes: [{ fields: ['applicant_id'] }, { fields: ['status'] }, { fields: ['status', 'created_at'] }],
  }
);

module.exports = PartnerApplication;
