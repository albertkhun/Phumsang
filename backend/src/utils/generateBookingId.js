const crypto = require('crypto');
const { dateInBusinessTz } = require('./dates');

// Public booking ID: PHS + the day the booking was made (YYMMDD, India
// time) + 3 random digits, e.g. PHS261223482. Used for online and
// owner-entered bookings alike. 3 digits give 1,000 IDs per day, shared with
// abandoned checkouts, so createBooking (bookingService) asks for more digits
// once it keeps hitting IDs that are taken.
//
// Older bookings keep their earlier IDs (e.g. PHUMSANG-HS21112026N7QX);
// nothing parses the format, IDs are only looked up as plain strings.
const generateBookingId = (digits = 3) => {
  const [yyyy, mm, dd] = dateInBusinessTz(new Date()).split('-');
  const randomPart = String(crypto.randomInt(0, 10 ** digits)).padStart(digits, '0');
  return `PHS${yyyy.slice(2)}${mm}${dd}${randomPart}`;
};

module.exports = generateBookingId;
