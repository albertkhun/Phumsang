const generateBookingId = (period) => {
  const datePart = new Date()
    .toLocaleDateString('en-GB')
    .split('/')
    .join('');

  const periodPart = period === 'day' ? 'D' : 'N';

  const randomPart = Math.random()
    .toString(36)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3);

  return `PHUMDHIX-HS${datePart}${periodPart}${randomPart}`;
};

module.exports = generateBookingId;