const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

// e.g. PHUMSANG-HS21112026N7QX
// Previously the random part came from Math.random().toString(36), whose
// first character is always "0", leaving only ~1,300 IDs per day.
const generateBookingId = (period) => {
  const datePart = new Date()
    .toLocaleDateString('en-GB')
    .split('/')
    .join('');

  const periodPart = period === 'day' ? 'D' : 'N';

  const randomPart = Array.from(crypto.randomBytes(3), (b) => ALPHABET[b % ALPHABET.length]).join('');

  return `PHUMSANG-HS${datePart}${periodPart}${randomPart}`;
};

module.exports = generateBookingId;
