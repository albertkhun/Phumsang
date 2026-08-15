import { useAuth } from '../../context/AuthContext';

export default function Topbar({ searchPlaceholder = 'Search bookings, guests...' }) {
  const { user } = useAuth();
  const initial = (user?.fullName || user?.phone || '?').charAt(0).toUpperCase();

  return (
    <header className="flex items-center gap-4 border-b border-ink-500/10 bg-white px-8 py-4">
      <div className="relative flex-1 max-w-md">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
        <input
          type="text"
          placeholder={searchPlaceholder}
          className="w-full rounded-xl border border-ink-500/10 bg-sand-50 py-2.5 pl-9 pr-4 text-sm text-ink-900 placeholder:text-ink-500 focus:border-lake-400 focus:outline-none"
        />
      </div>

      <div className="ml-auto flex items-center gap-5">
        <button
          type="button"
          className="flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-700"
        >
          <HelpIcon className="h-4 w-4" />
          Support
        </button>

        <button type="button" className="relative text-ink-500 hover:text-ink-700">
          <BellIcon className="h-5 w-5" />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500" />
        </button>

        <div className="flex items-center gap-2.5">
          <div>
            <p className="text-right text-sm font-semibold leading-tight text-ink-900">
              {user?.fullName || user?.phone}
            </p>
            <p className="text-right text-xs leading-tight text-ink-500">Owner</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-lake-100 text-sm font-semibold text-lake-700">
            {initial}
          </div>
        </div>
      </div>
    </header>
  );
}

function SearchIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" strokeLinecap="round" />
    </svg>
  );
}
function HelpIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 1-1 1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 16.5v.01" strokeLinecap="round" />
    </svg>
  );
}
function BellIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 19a2 2 0 0 0 4 0" strokeLinecap="round" />
    </svg>
  );
}