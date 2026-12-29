const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');

// Availability of one (homestay, date, period) unit. Day and night are
// independent. A row only exists once a unit has been booked, closed, or
// otherwise touched — every other unit is implicitly 'available'.
// slotService reshapes rows into the { date, day: {...}, night: {...} }
// objects the calendars expect.
class Slot extends Model {}

Slot.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    homestayId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    // 'YYYY-MM-DD'
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    period: {
      type: DataTypes.ENUM('day', 'night'),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('available', 'booked', 'closed'),
      allowNull: false,
      defaultValue: 'available',
    },
    // The in-platform booking holding this unit, if any.
    bookingId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    // true when marked booked manually by the owner (phone/WhatsApp/walk-in)
    // rather than through an in-platform paid booking.
    manuallyBooked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: 'Slot',
    tableName: 'slots',
    // By date: which homestays are taken on the day a guest searches for.
    indexes: [{ unique: true, fields: ['homestay_id', 'date', 'period'] }, { fields: ['date', 'status'] }],
  }
);

module.exports = Slot;
