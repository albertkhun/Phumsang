// India-only phone handling: the UI only ever collects the 10-digit local
// number (e.g. 7085517779) and this helper adds the +91 country code before
// it's sent to the backend, which stores +91XXXXXXXXXX.
export const toApiPhone = (localDigits) => `+91${localDigits}`;

// "+919876543210" → "9876543210" (for pre-filling inputs).
export const toLocalPhone = (apiPhone) => String(apiPhone || '').replace(/\D/g, '').slice(-10);

// Keeps only digits and caps at 10, so paste/typing can't exceed a valid
// Indian mobile number.
export const sanitizeLocalPhone = (value) => value.replace(/\D/g, '').slice(0, 10);

export const isValidLocalPhone = (localDigits) => /^[6-9]\d{9}$/.test(localDigits);

// "+919876543210" → "+91 98765 43210"
export const formatPhone = (apiPhone) => {
  const local = toLocalPhone(apiPhone);
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : apiPhone || '';
};
