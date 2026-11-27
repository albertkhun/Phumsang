const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');

// Platform-wide settings as key → JSON value (advance per slot, platform
// fee, contact details…). Read through services/settingsService.js, which
// supplies defaults for keys that were never saved.
class Setting extends Model {}

Setting.init(
  {
    key: { type: DataTypes.STRING(64), primaryKey: true },
    value: { type: DataTypes.JSON, allowNull: true },
  },
  { sequelize, modelName: 'Setting', tableName: 'settings' }
);

module.exports = Setting;
