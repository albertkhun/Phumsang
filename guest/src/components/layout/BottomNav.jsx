import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const items = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/map', label: 'Map', icon: 'map' },
  { to: '/bookings', label: 'Bookings', icon: 'luggage' },
  { to: '/favorites', label: 'Saved', icon: 'favorite' },
];

// Logged-out visitors only see pages that work without an account.
const guestItems = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/explore', label: 'Homestays', icon: 'explore' },
  { to: '/map', label: 'Map', icon: 'map' },
];

export default function BottomNav() {
  const { isAuthenticated } = useAuth();

  const profileItem = isAuthenticated
    ? { to: '/profile', label: 'Profile', icon: 'person' }
    : { to: '/login', label: 'Sign in', icon: 'person' };

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 px-3 md:hidden"
      style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
    >
      <div className={`grid ${isAuthenticated ? 'grid-cols-5' : 'grid-cols-4'} rounded-[22px] border border-outline-variant/70 bg-surface-bright/90 p-1.5 shadow-pill backdrop-blur-xl`}>
        {[...(isAuthenticated ? items : guestItems), profileItem].map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 font-label-sm text-[10.5px] font-semibold tracking-normal transition-colors ${
                isActive ? 'bg-btn text-on-primary' : 'text-on-surface-variant active:bg-surface-container'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span aria-hidden="true" className={`material-symbols-outlined !text-[23px] ${isActive ? 'filled' : ''}`}>{item.icon}</span>
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}