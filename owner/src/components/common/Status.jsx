// Quiet status: a small dot in the meaning's color plus plain text.
const DOT = {
  teal: 'bg-lake-500',
  amber: 'bg-accent-400',
  neutral: 'bg-ink-300',
  red: 'bg-red-500',
};

export default function Status({ tone = 'neutral', children, className = '', wrap = false }) {
  return (
    <span
      className={`inline-flex gap-1.5 text-xs font-medium leading-4 text-ink-700 ${
        wrap ? 'items-start' : 'items-center whitespace-nowrap'
      } ${className}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${wrap ? 'mt-[5px]' : ''} ${DOT[tone] || DOT.neutral}`} />
      {children}
    </span>
  );
}
