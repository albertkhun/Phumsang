import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from '../notifications/NotificationBell';
import { NAV_ITEMS } from './navItems';

export default function DesktopSidebar({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-ink-500/10 bg-white px-5 py-6">
        <div className="flex items-center justify-between">
          <p className="px-2 font-display text-xl font-semibold italic text-lake-800">PhumdhiX</p>
          <NotificationBell />
        </div>
        <p className="px-2 text-xs font-medium uppercase tracking-wide text-ink-500">Admin Portal</p>

        <nav className="mt-6 flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item, i) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link-active font-semibold' : ''}`}
            >
              <span className="mr-2 inline-block w-5 text-right text-xs text-ink-300">{i + 1}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 border-t border-ink-500/10 pt-4">
          <p className="truncate px-2 text-sm font-medium text-ink-900">{user?.fullName || 'Admin'}</p>
          <p className="truncate px-2 text-xs text-ink-500">{user?.email}</p>
          <button
            onClick={logout}
            className="mt-2 w-full rounded-lg px-3 py-2 text-center text-sm text-red-600 hover:bg-red-50"
          >
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 bg-sand-50">{children}</main>
    </div>
  );
}
