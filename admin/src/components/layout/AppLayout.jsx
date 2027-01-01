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
import { AskProvider } from '../ui/confirm';
import { Toaster } from '../ui/toast';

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
      <div className="min-h-dvh pb-[calc(56px+env(safe-area-inset-bottom))]">
        <MobileHeader />
        <main><Page /></main>
        <MobileBottomNav onMenuClick={() => setDrawerOpen((o) => !o)} menuOpen={drawerOpen} />
        <MobileMoreDrawer open={drawerOpen} onClose={closeDrawer} />
      </div>
    );
  }

  return (
    <DesktopSidebar>
      <Topbar />
      <main id="main"><Page /></main>
    </DesktopSidebar>
  );
}

export default function AppLayout() {
  return (
    <NotificationProvider>
      <Toaster>
        <AskProvider>
          <Shell />
          <NotificationToast />
        </AskProvider>
      </Toaster>
    </NotificationProvider>
  );
}
