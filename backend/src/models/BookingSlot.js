const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');

// The (date, period) units a booking covers. One row per unit so they can be
// filtered by date in SQL (e.g. "upcoming bookings").
class BookingSlot extends Model {
  toJSON() {
    const v = this.get();
    return { date: v.date, period: v.period };
  }
}

BookingSlot.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    bookingId: {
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
  },
  {
    sequelize,
    modelName: 'BookingSlot',
    tableName: 'booking_slots',
    timestamps: false,
    // (date, booking_id) answers the "bookings with a slot on/between dates"
    // subqueries from the index alone.
    indexes: [{ fields: ['booking_id'] }, { fields: ['date', 'booking_id'] }],
  }
);

module.exports = BookingSlot;
