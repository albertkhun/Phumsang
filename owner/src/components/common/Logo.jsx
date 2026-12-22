// Phumsang brand logo for the owner portal (image based, same files as the guest app).
// Files live in /public:
//   logo-compact.webp       → dark text, for light backgrounds   (default)
//   logo-compact-light.webp → white text, for photos / dark areas
//   logo.webp               → full lockup with "Stay close to nature" (dark)
//   logo-light.webp         → full lockup with tagline (light)
//
//   tone="dark"  → on light backgrounds (default)
//   tone="light" → on photos / dark sections
//   size         → "sm" (mobile header), "md" (sidebar / forms), "lg" (auth pages)
//   tagline      → use the full lockup that includes the tagline
//   suffix       → small portal label shown beside the logo (e.g. "Owner", "Pro owner")
// All logo files share the same aspect ratio, so swapping variants never shifts layout.
const SIZES = {
  sm: 'h-8',
  md: 'h-9 sm:h-10',
  lg: 'h-12 sm:h-14',
};

export default function Logo({ className = '', tone = 'dark', size = 'md', tagline = false, suffix }) {
  const light = tone === 'light';
  const src = tagline
    ? light ? '/logo-light.webp' : '/logo.webp'
    : light ? '/logo-compact-light.webp' : '/logo-compact.webp';

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <img
        src={src}
        alt="Phumsang"
        width={tagline ? 1200 : 1000}
        height={tagline ? 366 : 305}
        draggable="false"
        className={`block w-auto shrink-0 select-none object-contain ${SIZES[size] || SIZES.md}`}
      />
      {suffix && (
        <>
          <span aria-hidden="true" className={`h-5 w-px shrink-0 ${light ? 'bg-white/30' : 'bg-line'}`} />
          <span
            className={`whitespace-nowrap text-[10px] font-semibold uppercase leading-none tracking-[0.08em] ${
              light ? 'text-white/70' : 'text-ink-500'
            }`}
          >
            {suffix}
          </span>
        </>
      )}
    </span>
  );
}