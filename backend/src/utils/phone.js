// India-only mobile numbers, stored as +91XXXXXXXXXX.
// Accepts "9876543210", "+91 98765 43210", "919876543210", "+919876543210".
// Returns the normalized number, or null when it isn't a valid Indian mobile.
const normalizePhone = (input) => {
  const digits = String(input || '').replace(/\D/g, '');
  let local = digits;
  if (digits.length === 12 && digits.startsWith('91')) local = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) local = digits.slice(1);
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
};

module.exports = { normalizePhone };
