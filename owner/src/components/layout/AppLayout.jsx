import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import useIsMobile from '../../hooks/useIsMobile';
import { PageSkeleton } from '../common/Skeleton';
import DesktopSidebar from './DesktopSidebar';
import MobileHeader from './MobileHeader';
import MobileBottomNav from './MobileBottomNav';
import MobileMoreDrawer from './MobileMoreDrawer';
import Topbar from './Topbar';
import AdminActingBanner from './AdminActingBanner';
import { NotificationProvider } from '../../context/NotificationContext';
import NotificationToast from '../notifications/NotificationToast';

// The sidebar and header stay on screen while a page's code loads.
function Page() {
  return (
    <Suspense fallback={<div className="page"><PageSkeleton /></div>}>
      <Outlet />
    </Suspense>
  );
}

function Shell() {
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (isMobile) {
    return (
      <div className="min-h-screen bg-sand-50 pb-[calc(64px+env(safe-area-inset-bottom))]">
        <AdminActingBanner />
        <MobileHeader onMenuClick={() => setDrawerOpen(true)} />
        <Page />
        <MobileBottomNav />
        <MobileMoreDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      </div>
    );
  }

  return (
    <DesktopSidebar>
      <AdminActingBanner />
      <Topbar />
      <Page />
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
