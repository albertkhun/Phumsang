import { Outlet } from 'react-router-dom';
import useIsMobile from '../../hooks/useIsMobile';
import DesktopSidebar from './DesktopSidebar';
import MobileBottomNav from './MobileBottomNav';
import { NotificationProvider } from '../../context/NotificationContext';
import NotificationBell from '../notifications/NotificationBell';
import NotificationToast from '../notifications/NotificationToast';

function Shell() {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div className="min-h-screen bg-sand-50 pb-20">
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-ink-500/10 bg-white/95 px-4 py-2 backdrop-blur">
          <p className="font-display text-lg font-semibold italic text-lake-800">Phumsang</p>
          <NotificationBell mobile />
        </header>
        <Outlet />
        <MobileBottomNav />
      </div>
    );
  }

  return (
    <DesktopSidebar>
      <Outlet />
    </DesktopSidebar>
  );
}

export default function AppLayout() {
  return (
    <NotificationProvider>
      <Shell />
      <NotificationToast />
    </NotificationProvider>
  );
}