import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationBell from '../notifications/NotificationBell';
import { SearchInput } from '../ui';

export default function Topbar() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  return (
    <header className="bar bar-top sticky top-0 z-30">
      <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-4 px-8">
        <form
          role="search"
          className="w-full max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) navigate(`/bookings?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <SearchInput value={q} onChange={setQ} placeholder="Find a booking by ID, guest or phone" />
        </form>
        <NotificationBell />
      </div>
    </header>
  );
}
