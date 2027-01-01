import { useAuth } from '../../context/AuthContext';
import { Sheet } from '../ui/Sheet';
import { NavRow, NavGroup, LogoutRow } from './DesktopSidebar';
import { NAV_GROUPS, ACCOUNT_ITEMS } from './navItems';

// Every module, in a sheet that can be dragged away.
export default function MobileMoreDrawer({ open, onClose }) {
  const { user } = useAuth();
  return (
    <Sheet open={open} onClose={onClose} title={user?.fullName || 'Admin'}>
      <p className="-mt-3 truncate pb-4 text-ink-500">{user?.email}</p>
      <nav aria-label="All pages" className="-mx-2.5">
        {[...NAV_GROUPS, { label: 'Account', items: ACCOUNT_ITEMS }].map((group, i) => (
          <NavGroup key={group.label || i} group={group}>
            {group.items.map((item) => (
              <NavRow key={item.to} item={item} onClick={onClose} tall />
            ))}
            {group.label === 'Account' && <LogoutRow tall />}
          </NavGroup>
        ))}
      </nav>
    </Sheet>
  );
}
