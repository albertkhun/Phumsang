const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');

// Every web address a homestay has had (phumsang.in/<slug>), including the
// current one (homestays.slug). Old addresses keep leading to the homestay,
// and the primary key means one is never given to another homestay.
class HomestaySlug extends Model {}

HomestaySlug.init(
  {
    slug: { type: DataTypes.STRING(100), primaryKey: true },
    homestayId: { type: DataTypes.UUID, allowNull: false },
  },
  {
    sequelize,
    modelName: 'HomestaySlug',
    tableName: 'homestay_slugs',
    updatedAt: false,
    indexes: [{ fields: ['homestay_id'] }],
  }
);

module.exports = HomestaySlug;
