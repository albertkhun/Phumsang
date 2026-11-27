const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, ref } = require('./serialize');

class Favorite extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      guest: v.guestId,
      homestay: ref(v.homestay, v.homestayId),
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

Favorite.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    guestId: { type: DataTypes.UUID, allowNull: false },
    homestayId: { type: DataTypes.UUID, allowNull: false },
  },
  {
    sequelize,
    modelName: 'Favorite',
    tableName: 'favorites',
    // A guest can only favorite a given homestay once.
    indexes: [{ unique: true, fields: ['guest_id', 'homestay_id'] }],
  }
);

module.exports = Favorite;
