// Flat PhumdhiX mark for the owner portal: a house on a phumdi over the
// water line, drawn in one solid color. The guest app keeps its own logo.
export function LogoMark({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M7 13.5V9.25L12 5l5 4.25v4.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11 13.5v-2a1 1 0 0 1 2 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path
        d="M2.75 15.25c0-.83 4.14-1.5 9.25-1.5s9.25.67 9.25 1.5-4.14 1.5-9.25 1.5-9.25-.67-9.25-1.5Z"
        fill="currentColor"
      />
      <path
        d="M5.5 19.5c1.08-.67 2.17-.67 3.25 0s2.17.67 3.25 0 2.17-.67 3.25 0 2.17.67 3.25 0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Logo({ className = '', suffix }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className="h-7 w-7 shrink-0 text-lake-800" />
      <span className="text-base font-semibold leading-none text-ink-900">PhumdhiX</span>
      {suffix && <span className="text-sm leading-none text-ink-500">{suffix}</span>}
    </span>
  );
}
