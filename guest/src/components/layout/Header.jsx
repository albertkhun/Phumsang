import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/map', label: 'Explore Map' },
  { to: '/bookings', label: 'My Bookings' },
  { to: '/favorites', label: 'Favorites' },
];

// Logged-out visitors only see pages that work without an account.
const GUEST_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/explore', label: 'Explore' },
  { to: '/map', label: 'Map' },
];

function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

// `overlay` → transparent with light text while sitting on top of a hero photo;
// becomes the solid sand bar once the page scrolls.
export default function Header({ overlay = false }) {
  const { user, isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!overlay) return undefined;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [overlay]);

  const light = overlay && !scrolled;

  const navLinkClass = ({ isActive }) =>
    `rounded-md px-4 py-2 font-body-md text-[14px] font-medium transition-colors ${
      light
        ? isActive
          ? 'bg-white/15 text-white'
          : 'text-white/80 hover:bg-white/10 hover:text-white'
        : isActive
          ? 'bg-orange-50 font-semibold text-brand'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
    }`;

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 transition-[background-color,border-color] duration-300 ${
        light
          ? 'border-b border-transparent bg-transparent'
          : 'border-b border-gray-100 bg-white'
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-container-max items-center justify-between px-margin-mobile md:px-gutter">
        <Link to="/" aria-label="phumdix.in home" className="rounded-md">
          <Logo tone={light ? 'light' : 'dark'} />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {(isAuthenticated ? LINKS : GUEST_LINKS).map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={navLinkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/become-partner"
            className={`hidden rounded-md px-4 py-2 font-body-md text-[14px] font-medium transition-colors lg:inline-flex ${
              light ? 'text-white/80 hover:text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`}
          >
            List your homestay
          </Link>
          {isAuthenticated ? (
            <Link
              to="/profile"
              aria-label="Profile"
              className={`flex h-10 w-10 items-center justify-center rounded-full text-[15px] font-semibold transition-colors ${
                light
                  ? 'bg-white/15 text-white ring-1 ring-white/30 backdrop-blur-md hover:bg-white/25'
                  : 'bg-brand text-white hover:bg-brand-dark'
              }`}
            >
              {initials(user?.fullName) || <span className="material-symbols-outlined text-[20px]">person</span>}
            </Link>
          ) : (
            <Link
              to="/login"
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-4 py-2 font-body-md text-[14px] font-semibold transition-all active:scale-95 ${
                light
                  ? 'bg-white/15 text-white ring-1 ring-white/30 backdrop-blur-md hover:bg-white/25'
                  : 'bg-brand text-white hover:bg-brand-dark'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">person</span>
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}