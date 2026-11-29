// phumdix.in wordmark in the YumVR brand style (github.com/albertkhun/Yum,
// .yumvr-logo-wrap / .yumvr-name): a white 38px mark tile with an orange
// border and glow, then "phumdix" in Outfit 800 with ".in" as gradient text.
//   tone="dark"  → on light backgrounds (default)
//   tone="light" → on photos / dark sections (footer)
//   size="lg"    → large, for full-screen loading/status pages
//   tagline      → small uppercase line under the name (header)
// Sizes are in em so the whole mark scales together.
const SIZES = {
  md: 'text-[19px] sm:text-[21.6px]',
  lg: 'text-[32px]',
};

export default function Logo({ className = '', tone = 'dark', size = 'md', tagline = false }) {
  const light = tone === 'light';
  return (
    <span className={`group/logo inline-flex shrink-0 items-center gap-[0.5em] leading-none ${SIZES[size] || SIZES.md} ${className}`}>
      <span
        aria-hidden="true"
        className="flex h-[2em] w-[2em] shrink-0 items-center justify-center rounded-[0.53em] border-[1.5px] border-[rgba(232,93,4,0.15)] bg-white shadow-brand transition-[box-shadow,transform] duration-200 group-hover/logo:scale-105 group-hover/logo:shadow-brand-hover"
      >
        <span className="material-symbols-outlined filled text-brand-gradient !text-[1.2em]">cottage</span>
      </span>
      <span className="flex flex-col gap-px">
        <span className="font-brand text-[1em] font-extrabold leading-none tracking-[-0.02em]">
          <span className={light ? 'text-white' : 'text-[#1a1a1a]'}>phumdix</span>
          <span className={`font-black tracking-[-0.01em] ${light ? 'text-brand-gradient-light' : 'text-brand-gradient'}`}>.in</span>
        </span>
        {tagline && (
          <span
            className={`mt-px hidden font-sans text-[9px] font-medium uppercase leading-none tracking-[0.06em] sm:block ${
              light ? 'text-white/70' : 'text-gray-400'
            }`}
          >
            Floating homestays
          </span>
        )}
      </span>
    </span>
  );
}
