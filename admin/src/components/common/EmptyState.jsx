import Icon from './Icon';

export default function EmptyState({ title, subtitle, action, icon = 'inbox' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-300 bg-white px-6 py-12 text-center">
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-sand-100 text-ink-500">
        <Icon name={icon} size={22} />
      </span>
      <p className="text-base font-medium text-ink-900">{title}</p>
      {subtitle && <p className="mt-1 max-w-sm text-sm text-ink-500">{subtitle}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
