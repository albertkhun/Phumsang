import { NavLink } from 'react-router-dom';
import Icon from '../common/Icon';

// Five fixed tabs. Everything else lives in the menu drawer (MobileMoreDrawer).
const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar_month' },
  { to: '/bookings/new', label: 'Add', icon: 'edit_calendar' },
  { to: '/bookings', label: 'Bookings', icon: 'receipt_long', end: true },
  { to: '/settings', label: 'Profile', icon: 'person' },
];

export default function MobileBottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-16 items-stretch justify-around px-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex w-16 flex-col items-center justify-center gap-1 text-xs transition-colors ${
                isActive ? 'font-medium text-lake-800' : 'text-ink-500'
              }`
            }
          >
            <Icon name={item.icon} size={22} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
