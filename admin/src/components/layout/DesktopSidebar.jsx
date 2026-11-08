import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from '../notifications/NotificationBell';

const navItems = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/applications', label: 'Partner Applications' },
  { to: '/homestays', label: 'Homestays' },
  { to: '/bookings', label: 'Bookings' },
  { to: '/users', label: 'Users' },
];

export default function DesktopSidebar({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-64 shrink-0 flex-col border-r border-ink-500/10 bg-white px-5 py-6">
        <div className="flex items-center justify-between">
          <p className="px-2 font-display text-xl font-semibold text-lake-800">StayLoktak</p>
          <NotificationBell />
        </div>
        <p className="px-2 text-xs font-medium uppercase tracking-wide text-ink-500">
          Admin Panel
        </p>

        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'sidebar-link-active font-semibold' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-6 border-t border-ink-500/10 pt-4">
          <p className="px-2 text-sm font-medium text-ink-900">{user?.phone}</p>
          <button
            onClick={logout}
            className="mt-2 w-full rounded-lg px-3 py-2 text-center text-sm text-red-600 hover:bg-red-50"
          >
            Log out
          </button>
        </div>
      </aside>

      <main className="flex-1 bg-sand-50">{children}</main>
    </div>
  );
}