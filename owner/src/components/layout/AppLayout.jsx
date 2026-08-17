import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import useIsMobile from '../../hooks/useIsMobile';
import DesktopSidebar from './DesktopSidebar';
import MobileHeader from './MobileHeader';
import MobileBottomNav from './MobileBottomNav';
import MobileMoreDrawer from './MobileMoreDrawer';
import Topbar from './Topbar';

export default function AppLayout() {
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (isMobile) {
    return (
      <div className="min-h-screen bg-sand-50 pb-20">
        <MobileHeader onMenuClick={() => setDrawerOpen(true)} />
        <Outlet />
        <MobileBottomNav />
        <MobileMoreDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      </div>
    );
  }

  return (
    <DesktopSidebar>
      <Topbar />
      <Outlet />
    </DesktopSidebar>
  );
}