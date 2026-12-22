const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');

// One row per browser/device that allowed notifications (Web Push).
// The endpoint is the push-service URL Chrome hands out for that device.
class PushSubscription extends Model {}

PushSubscription.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: { type: DataTypes.UUID, allowNull: false },
    endpoint: { type: DataTypes.TEXT, allowNull: false },
    // sha256 of the endpoint: MySQL can't put a unique index on TEXT.
    endpointHash: { type: DataTypes.STRING(64), allowNull: false },
    p256dh: { type: DataTypes.STRING(255), allowNull: false },
    auth: { type: DataTypes.STRING(255), allowNull: false },
    userAgent: { type: DataTypes.STRING(255), allowNull: true },
    lastSuccessAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'PushSubscription',
    tableName: 'push_subscriptions',
    indexes: [{ unique: true, fields: ['endpoint_hash'] }, { fields: ['user_id'] }],
  }
);

module.exports = PushSubscription;
