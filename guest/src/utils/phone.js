// India-only phone handling: the UI only ever collects the 10-digit local
// number (e.g. 7085517779) and this helper adds the +91 country code before
// it's sent to the backend, which expects a full E.164-ish string.
export const toApiPhone = (localDigits) => `+91${localDigits}`;

// Keeps only digits and caps at 10, so paste/typing can't exceed a valid
// Indian mobile number.
export const sanitizeLocalPhone = (value) => value.replace(/\D/g, '').slice(0, 10);

export const isValidLocalPhone = (localDigits) => /^[6-9]\d{9}$/.test(localDigits);
