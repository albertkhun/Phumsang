import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from '../notifications/NotificationBell';
import Icon from '../common/Icon';

export default function Topbar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const initial = (user?.fullName || user?.email || '?').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-line bg-white px-8">
      <form
        role="search"
        className="relative w-full max-w-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) navigate(`/bookings?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search bookings"
          placeholder="Search bookings by ID, guest or phone"
          className="h-9 w-full rounded-lg border border-transparent bg-sand-100 pl-9 pr-3 text-sm text-ink-900 transition-[border-color,background-color] placeholder:text-ink-500 focus:border-lake-500 focus:bg-white focus:outline-none"
        />
      </form>

      <div className="ml-auto flex items-center gap-4">
        <NotificationBell />
        <div className="h-6 w-px bg-line" aria-hidden="true" />
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-medium leading-5 text-ink-900">{user?.fullName || 'Admin'}</p>
            <p className="max-w-[14rem] truncate text-xs leading-4 text-ink-500">{user?.email}</p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lake-50 text-xs font-medium text-lake-800">
            {initial}
          </span>
        </div>
      </div>
    </header>
  );
}
