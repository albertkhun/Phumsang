const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact } = require('./serialize');

// One row per recipient (fan-out), so read/unread state is per user.
class Notification extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      recipient: v.recipientId,
      recipientRole: v.recipientRole,
      type: v.type,
      title: v.title,
      message: v.message,
      data: v.data,
      entity: { kind: v.entityKind, id: v.entityId },
      dedupeKey: v.dedupeKey,
      readAt: v.readAt,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

Notification.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    recipientId: { type: DataTypes.UUID, allowNull: false },
    recipientRole: {
      type: DataTypes.ENUM('admin', 'owner', 'guest'),
      allowNull: false,
    },
    type: { type: DataTypes.STRING(64), allowNull: false }, // e.g. 'booking.confirmed'
    title: { type: DataTypes.STRING(200), allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    // Snapshot payload for the UI.
    data: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    entityKind: { type: DataTypes.STRING(32), allowNull: true }, // e.g. 'booking'
    entityId: { type: DataTypes.STRING(64), allowNull: true }, // e.g. bookingId
    // Same event + same recipient can only exist once.
    dedupeKey: { type: DataTypes.STRING(191), allowNull: false },
    readAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    // Millisecond precision: the admin panel pages through history with
    // a "createdAt < before" cursor, which needs sub-second ordering.
    createdAt: { type: DataTypes.DATE(3), allowNull: false },
    updatedAt: { type: DataTypes.DATE(3), allowNull: false },
  },
  {
    sequelize,
    modelName: 'Notification',
    tableName: 'notifications',
    indexes: [
      { unique: true, fields: ['recipient_id', 'dedupe_key'] },
      { fields: ['recipient_id', 'created_at'] },
      { fields: ['recipient_id', 'read_at'] },
    ],
  }
);

module.exports = Notification;
