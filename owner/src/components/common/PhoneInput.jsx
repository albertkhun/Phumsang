import { sanitizeLocalPhone } from '../../utils/phone';

// Fixed +91 prefix + 10-digit input, used anywhere a phone number is collected.
export default function PhoneInput({ value, onChange, className = '', autoFocus = false, id }) {
  return (
    <div
      className={`flex h-10 overflow-hidden rounded-lg border border-field bg-white shadow-soft transition-[border-color,box-shadow] focus-within:border-lake-500 focus-within:ring-2 focus-within:ring-lake-500/15 touch:h-11 ${className}`}
    >
      <span className="flex items-center border-r border-line bg-sand-100 px-3 font-mono text-sm text-ink-700">+91</span>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoFocus={autoFocus}
        className="w-full bg-transparent px-3 text-sm text-ink-900 touch:text-base placeholder:text-ink-500 focus:outline-none"
        placeholder="10-digit number"
        value={value}
        onChange={(e) => onChange(sanitizeLocalPhone(e.target.value))}
        maxLength={10}
      />
    </div>
  );
}
