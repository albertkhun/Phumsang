import { Suspense, useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import useIsMobile from '../../hooks/useIsMobile';
import { PageSkeleton } from '../common/Skeleton';
import DesktopSidebar from './DesktopSidebar';
import Topbar from './Topbar';
import MobileHeader from './MobileHeader';
import MobileBottomNav from './MobileBottomNav';
import MobileMoreDrawer from './MobileMoreDrawer';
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
  const { pathname } = useLocation();
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  useEffect(closeDrawer, [pathname, closeDrawer]);

  if (isMobile) {
    return (
      <div className="min-h-dvh bg-sand-50 pb-[calc(64px+env(safe-area-inset-bottom))]">
        <MobileHeader onMenuClick={() => setDrawerOpen(true)} />
        <Page />
        <MobileBottomNav onMenuClick={() => setDrawerOpen((o) => !o)} menuOpen={drawerOpen} />
        <MobileMoreDrawer open={drawerOpen} onClose={closeDrawer} />
      </div>
    );
  }

  return (
    <DesktopSidebar>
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
