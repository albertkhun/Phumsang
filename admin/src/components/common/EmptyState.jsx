export default function EmptyState({ title, subtitle }) {
  return (
    <div className="px-4 py-12 text-center md:px-5">
      <p className="text-base font-semibold text-ink-900">{title}</p>
      {subtitle && <p className="mx-auto mt-1 max-w-prose text-ink-500">{subtitle}</p>}
    </div>
  );
}
