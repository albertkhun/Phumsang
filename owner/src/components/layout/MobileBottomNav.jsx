import { NavLink } from 'react-router-dom';

// Matches the reference mobile design exactly: 4 fixed items with a Material
// Symbols icon on top and a label below. Everything else (My Homestays,
// History, Customers, Settings, Support, etc.) lives behind the header's
// hamburger menu (see MobileMoreDrawer), keeping this bar uncluttered.
const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: 'home' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar_month' },
  { to: '/bookings', label: 'Bookings', icon: 'receipt_long' },
  { to: '/settings', label: 'Profile', icon: 'person' },
];

export default function MobileBottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 h-16 border-t border-ink-500/10 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="flex h-full items-stretch justify-around px-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex w-16 flex-col items-center justify-center gap-0.5 text-xs font-medium transition ${
                isActive ? 'text-lake-800' : 'text-ink-500'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
                <span className={`mt-0.5 h-0.5 w-5 rounded-full ${isActive ? 'bg-lake-800' : 'bg-transparent'}`} />
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
