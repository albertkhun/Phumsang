import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const items = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/search', label: 'Search', icon: 'search' },
  { to: '/bookings', label: 'Bookings', icon: 'luggage' },
  { to: '/favorites', label: 'Favorites', icon: 'favorite' },
];

export default function BottomNav() {
  const { isAuthenticated } = useAuth();

  const profileItem = isAuthenticated
    ? { to: '/profile', label: 'Profile', icon: 'person' }
    : { to: '/login', label: 'Login', icon: 'person' };

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-outline-variant/30 shadow-[0_-2px_10px_rgba(0,0,0,0.06)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-5">
        {[...items, profileItem].map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-3.5 font-label-sm text-[11px] transition-colors ${
                isActive ? 'text-primary' : 'text-on-surface-variant'
              }`
            }
          >
            <span className="material-symbols-outlined !text-[25px]">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
