// phumdix.in wordmark — text only, styled like Booking.com's "Booking.com":
// a heavy lowercase name with the domain suffix in the accent colour.
//   tone="dark"  → on light backgrounds (default)
//   tone="light" → on photos / dark sections
export default function Logo({ className = '', tone = 'dark' }) {
  const name = tone === 'light' ? 'text-[#FBF7F0]' : 'text-primary';
  const suffix = tone === 'light' ? 'text-primary-fixed' : 'text-tertiary';
  return (
    <span className={`inline-flex shrink-0 items-baseline font-display text-[24px] font-bold leading-none tracking-[-0.03em] ${className}`}>
      <span className={name}>phumdix</span>
      <span className={suffix}>.in</span>
    </span>
  );
}
