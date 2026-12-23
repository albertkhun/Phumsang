const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact } = require('./serialize');

// A discount an owner sets on one homestay: separate Day and Night prices
// (per person) and/or a kitchen use charge that replace the normal prices
// while the schedule matches. The homestay's normal prices are never changed.
//
// scheduleType decides when it applies:
//   dates   → only the dates listed in `dates`
//   range   → every day from startDate to endDate (inclusive)
//   weekly  → every week on the days in `weekdays` (0 = Sunday … 6 = Saturday)
//   always  → every day, until deactivated or removed
class HomestayDiscount extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      id: v.id,
      homestay: v.homestayId,
      name: v.name,
      dayPrice: v.dayPrice === null ? null : v.dayPrice,
      nightPrice: v.nightPrice === null ? null : v.nightPrice,
      kitchenPrice: v.kitchenPrice === null ? null : v.kitchenPrice,
      scheduleType: v.scheduleType,
      dates: v.dates || [],
      startDate: v.startDate,
      endDate: v.endDate,
      weekdays: v.weekdays || [],
      isActive: v.isActive,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

HomestayDiscount.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    homestayId: { type: DataTypes.UUID, allowNull: false },
    // Optional label for the owner's own reference ("Winter offer").
    name: { type: DataTypes.STRING(80), allowNull: true },
    // Discounted per-person prices. null = no discount for that slot.
    dayPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: true, validate: { min: 0 } },
    nightPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: true, validate: { min: 0 } },
    // Discounted kitchen use charge (flat, paid at the homestay; 0 = free).
    // null = no kitchen discount.
    kitchenPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: true, validate: { min: 0 } },
    scheduleType: { type: DataTypes.ENUM('dates', 'range', 'weekly', 'always'), allowNull: false },
    // ['YYYY-MM-DD', ...] for 'dates'
    dates: { type: DataTypes.JSON, allowNull: true },
    startDate: { type: DataTypes.DATEONLY, allowNull: true },
    endDate: { type: DataTypes.DATEONLY, allowNull: true },
    // [0-6, ...] for 'weekly'
    weekdays: { type: DataTypes.JSON, allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    sequelize,
    modelName: 'HomestayDiscount',
    tableName: 'homestay_discounts',
    indexes: [{ fields: ['homestay_id', 'is_active'] }],
  }
);

module.exports = HomestayDiscount;