import { Link } from 'react-router-dom';
import NotificationBell from '../notifications/NotificationBell';
import Logo from '../common/Logo';

export default function MobileHeader() {
  return (
    <header className="bar bar-top sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
      <div className="flex h-[52px] items-center justify-between pl-4 pr-1.5">
        <Link to="/dashboard" aria-label="Phumsang admin dashboard">
          <Logo size="sm" suffix="Admin" />
        </Link>
        <NotificationBell />
      </div>
    </header>
  );
}
