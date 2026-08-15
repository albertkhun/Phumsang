import { sanitizeLocalPhone } from '../../utils/phone';

// Fixed +91 prefix badge + 10-digit input, e.g. entering "7085517779".
// Used anywhere a phone number is collected so the whole product feels consistent.
export default function PhoneInput({ value, onChange, className = '', autoFocus = false }) {
  return (
    <div className={`flex overflow-hidden rounded-xl border border-ink-500/15 bg-white focus-within:border-lake-500 focus-within:ring-2 focus-within:ring-lake-500/15 ${className}`}>
      <span className="flex items-center border-r border-ink-500/10 bg-sand-100 px-3 text-sm font-medium text-ink-700">
        +91
      </span>
      <input
        type="tel"
        inputMode="numeric"
        autoFocus={autoFocus}
        className="w-full bg-transparent px-3 py-3 text-sm text-ink-900 placeholder:text-ink-500/50 focus:outline-none"
        placeholder="7085517779"
        value={value}
        onChange={(e) => onChange(sanitizeLocalPhone(e.target.value))}
        maxLength={10}
      />
    </div>
  );
}
