import { Link } from 'react-router-dom';
import Icon from './Icon';

export function BackLink({ to, onClick, children }) {
  const cls = 'tap inline-flex items-center gap-1 text-sm text-ink-500 transition-colors hover:text-ink-900';
  const content = (
    <>
      <Icon name="arrow_back" size={16} />
      {children}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {content}
      </button>
    );
  }
  return (
    <Link to={to} className={cls}>
      {content}
    </Link>
  );
}

export default function PageHeader({ title, description, actions, back, aside }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && <BackLink to={back.to}>{back.label}</BackLink>}
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${back ? 'mt-3' : ''}`}>
          <h1 className="text-2xl font-medium leading-tight text-ink-900 md:text-[28px]">{title}</h1>
          {aside}
        </div>
        {description && <p className="mt-2 max-w-2xl text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
