export default function EmptyState({ title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl2 bg-white px-6 py-14 text-center shadow-soft">
      <p className="font-display text-lg text-ink-900">{title}</p>
      {subtitle && <p className="text-sm text-ink-500">{subtitle}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
