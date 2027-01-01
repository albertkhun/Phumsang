import { Link } from 'react-router-dom';
import NotificationBell from '../notifications/NotificationBell';
import Logo from '../common/Logo';
import Icon from '../common/Icon';

export default function MobileHeader({ onMenuClick }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center justify-between px-2">
        <button
          type="button"
          onClick={onMenuClick}
          className="tap flex h-10 w-10 items-center justify-center rounded-lg text-ink-900 transition-colors hover:bg-sand-100"
          aria-label="Open menu"
        >
          <Icon name="menu" size={22} />
        </button>

        <Link to="/dashboard" aria-label="Phumsang dashboard" className="tap">
          <Logo />
        </Link>

        <NotificationBell mobile />
      </div>
    </header>
  );
}
