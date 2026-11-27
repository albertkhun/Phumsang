// WhatsApp / SMS deep links. Nothing is sent automatically: these only open
// the app with the recipient and message filled in; the admin presses Send.
// Message wording comes from the backend template system.

const toDigits = (phone) => {
  const d = String(phone || '').replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d; // India default
};

export const whatsappLink = (phone, text) =>
  `https://wa.me/${toDigits(phone)}?text=${encodeURIComponent(text)}`;

// "?&body=" works on both Android and iOS.
export const smsLink = (phone, text) => `sms:+${toDigits(phone)}?&body=${encodeURIComponent(text)}`;
