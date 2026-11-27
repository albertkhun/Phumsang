const { sequelize } = require('../models');

// A booking is "ended" once every one of its slot dates is in the past.
// Runs periodically (see server.js) rather than on-demand, so guest/owner
// "history" lists stay correct even if nobody opens the app that day.
const completeEndedBookings = async () => {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const [result] = await sequelize.query(
      `UPDATE bookings b
          SET b.status = 'completed', b.updated_at = UTC_TIMESTAMP()
        WHERE b.status = 'confirmed'
          AND NOT EXISTS (
            SELECT 1 FROM booking_slots s WHERE s.booking_id = b.id AND s.date >= :today
          )`,
      { replacements: { today } }
    );
    return { updated: result.affectedRows || 0 };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[lifecycle] Failed to complete ended bookings:', err.message);
    return { updated: 0 };
  }
};

module.exports = completeEndedBookings;
