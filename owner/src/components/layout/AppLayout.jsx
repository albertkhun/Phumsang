import { Outlet } from 'react-router-dom';
import useIsMobile from '../../hooks/useIsMobile';
import DesktopSidebar from './DesktopSidebar';
import MobileBottomNav from './MobileBottomNav';
import Topbar from './Topbar';

export default function AppLayout() {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div className="min-h-screen bg-sand-50 pb-20">
        <Outlet />
        <MobileBottomNav />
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