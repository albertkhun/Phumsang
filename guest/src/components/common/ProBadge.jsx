// "Pro" badge for homestays whose owner is on the Pro plan (YumVR's green
// listing badge: .lc-badge-green).
export default function ProBadge({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[20px] bg-[rgba(220,252,231,0.92)] px-2 py-[3px] text-[10px] font-bold leading-[1.4] tracking-[0.01em] text-[#15803d] backdrop-blur-[8px] ${className}`}
    >
      <span className="material-symbols-outlined filled text-[12px]" aria-hidden="true">verified</span>
      Popular
    </span>
  );
}
