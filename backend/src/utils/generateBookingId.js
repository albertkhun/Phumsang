const crypto = require('crypto');
const { dateInBusinessTz } = require('./dates');

// Public booking ID: PHS + the day the booking was made (YYMMDD, India
// time) + 3 random digits, e.g. PHS261223482. Used for online and
// owner-entered bookings alike. With only 1,000 IDs per day, createBooking
// (bookingService) retries on the rare unique-key collision.
//
// Older bookings keep their earlier IDs (e.g. PHUMSANG-HS21112026N7QX);
// nothing parses the format, IDs are only looked up as plain strings.
//
// `period` (day / night) is no longer part of the ID; the argument is
// accepted and ignored so existing callers keep working.
// eslint-disable-next-line no-unused-vars
const generateBookingId = (period) => {
  const [yyyy, mm, dd] = dateInBusinessTz(new Date()).split('-');
  const randomPart = String(crypto.randomInt(0, 1000)).padStart(3, '0');
  return `PHS${yyyy.slice(2)}${mm}${dd}${randomPart}`;
};

module.exports = generateBookingId;
