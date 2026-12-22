// Phumsang brand logo (image based). Files live in /public:
//   logo-compact.webp       → dark text, for light backgrounds   (default)
//   logo-compact-light.webp → white text, for photos / dark areas
//   logo.webp               → full lockup with "Stay close to nature" (dark)
//   logo-light.webp         → full lockup with tagline (light)
//
//   tone="dark"  → on light backgrounds (default)
//   tone="light" → on photos / dark sections
//   size         → "md" (header / forms), "lg" (status pages), "xl" (footer, auth panel)
//   tagline      → use the full lockup that includes the tagline
// All logo files share the same aspect ratio, so swapping variants never shifts layout.
const SIZES = {
  md: 'h-9 sm:h-10',
  lg: 'h-14 sm:h-16',
  xl: 'h-20 sm:h-24',
};

export default function Logo({ className = '', tone = 'dark', size = 'md', tagline = false }) {
  const light = tone === 'light';
  const src = tagline
    ? light ? '/logo-light.webp' : '/logo.webp'
    : light ? '/logo-compact-light.webp' : '/logo-compact.webp';

  return (
    <img
      src={src}
      alt="Phumsang"
      width={tagline ? 1200 : 1000}
      height={tagline ? 366 : 305}
      draggable="false"
      className={`block w-auto shrink-0 select-none object-contain ${SIZES[size] || SIZES.md} ${className}`}
    />
  );
}