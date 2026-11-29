// PhumdhiX mark for the owner portal: a house on a phumdi over the water
// line, drawn in one solid color (currentColor).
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

// Wordmark in the YumVR brand style (github.com/albertkhun/Yum,
// .yumvr-logo-wrap / .yumvr-name): a white 38px tile with an orange border and
// glow holding the mark, then "Phumdhi" in Outfit 800 with "X" as gradient
// text, and an optional suffix ("Owner").
export default function Logo({ className = '', suffix }) {
  return (
    <span className={`group/logo inline-flex items-center gap-2.5 ${className}`}>
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] border-[1.5px] border-[rgba(232,93,4,0.15)] bg-white shadow-brand transition-[box-shadow,transform] duration-200 group-hover/logo:scale-105 group-hover/logo:shadow-[0_4px_16px_rgba(232,93,4,0.35)]">
        <LogoMark className="h-6 w-6 text-brand" />
      </span>
      <span className="flex flex-col gap-[3px]">
        <span className="font-brand text-[1.2rem] font-extrabold leading-none tracking-[-0.02em] text-[#1a1a1a]">
          Phumdhi<span className="text-brand-gradient font-black tracking-[-0.01em]">X</span>
        </span>
        {suffix && (
          <span className="text-[9px] font-medium uppercase leading-none tracking-[0.06em] text-gray-400">{suffix} portal</span>
        )}
      </span>
    </span>
  );
}
