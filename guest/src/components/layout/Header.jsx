import { Link, NavLink } from 'react-router-dom';
import Logo from '../common/Logo';

const navLinkClass = ({ isActive }) =>
  `font-body-md text-body-md transition-colors pb-1 ${
    isActive
      ? 'text-primary border-b-2 border-primary'
      : 'text-on-surface-variant hover:text-primary border-b-2 border-transparent'
  }`;

export default function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-surface/80 backdrop-blur-md shadow-sm">
      <div className="max-w-container-max mx-auto flex justify-between items-center px-margin-mobile md:px-gutter py-4">
        <Link to="/" aria-label="PhumdhiX home">
          <Logo />
        </Link>
        <nav className="hidden md:flex gap-8 items-center">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/search" className={navLinkClass}>
            Search
          </NavLink>
          <NavLink to="/bookings" className={navLinkClass}>
            My Bookings
          </NavLink>
          <NavLink to="/favorites" className={navLinkClass}>
            Favorites
          </NavLink>
        </nav>
        <Link
          to="/profile"
          aria-label="Profile"
          className="flex items-center justify-center bg-surface-container-low rounded-full p-2 text-on-surface hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined">person</span>
        </Link>
      </div>
    </header>
  );
}
