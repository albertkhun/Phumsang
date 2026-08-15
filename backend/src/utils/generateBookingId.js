// Human-friendly, sortable booking ID, e.g. SLK-20260710-8F3K1
const generateBookingId = () => {
  const datePart = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, '');
  const randomPart = Math.random()
    .toString(36)
    .toUpperCase()
    .slice(2, 7);
  return `SLK-${datePart}-${randomPart}`;
};

module.exports = generateBookingId;
