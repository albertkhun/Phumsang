import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const primaryItems = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/calendar', label: 'Calendar' },
  { to: '/bookings', label: 'Bookings' },
];

const moreItems = [
  { to: '/homestays', label: 'My Homestays' },
  { to: '/history', label: 'Booking History' },
  { to: '/customers', label: 'Customer History' },
  { to: '/settings', label: 'Settings' },
  { to: '/support', label: 'Help & Support' },
];

export default function MobileBottomNav() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, logout } = useAuth();

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-500/10 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-stretch justify-around">
          {primaryItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium ${
                  isActive ? 'text-lake-700' : 'text-ink-500'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <button
            onClick={() => setDrawerOpen(true)}
            className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium text-ink-500"
          >
            More
          </button>
        </div>
      </nav>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-full rounded-t-2xl bg-white p-6 pb-10">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink-500/20" />
            <p className="mb-3 text-sm font-medium text-ink-900">{user?.fullName || user?.phone}</p>

            <Link
              to="/homestays/new"
              onClick={() => setDrawerOpen(false)}
              className="mb-2 flex items-center justify-center gap-1.5 rounded-lg bg-lake-800 px-3 py-3 text-sm font-semibold text-white hover:bg-lake-700"
            >
              + Add New Homestay
            </Link>

            <div className="flex flex-col gap-1">
              {moreItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg px-3 py-3 text-sm font-medium text-ink-700 hover:bg-sand-100"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <a
              href={import.meta.env.VITE_GUEST_SITE_URL || 'http://localhost:5173'}
              className="mt-4 block rounded-lg px-3 py-3 text-center text-sm font-semibold text-lake-700 hover:bg-lake-50"
            >
              &larr; Back to PhumdhiX
            </a>
            <button
              onClick={logout}
              className="mt-1 w-full rounded-lg px-3 py-3 text-center text-sm text-red-600"
            >
              Log out
            </button>
          </div>
        </div>
      )}
    </>
  );
}
