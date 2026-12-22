import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Icon from '../common/Icon';
import { NavRow } from './DesktopSidebar';
import { NAV_GROUPS, ACCOUNT_ITEMS } from './navItems';

export default function MobileMoreDrawer({ open, onClose }) {
  const { user, logout } = useAuth();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 animate-fade bg-ink-900/40" onClick={onClose} />
      <div className="relative max-h-[85vh] w-full animate-rise overflow-y-auto rounded-t-2xl bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink-300" />
        <div className="mb-4 flex items-center justify-between gap-3 px-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink-900">{user?.fullName || 'Admin'}</p>
            <p className="truncate text-xs text-ink-500">{user?.email}</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost -mr-3 h-11 w-11 px-0" aria-label="Close menu">
            <Icon name="close" size={22} />
          </button>
        </div>

        {[...NAV_GROUPS, { label: 'Account', items: ACCOUNT_ITEMS }].map((group, i) => (
          <div key={group.label || i} className={i > 0 ? 'mt-4' : ''}>
            {group.label && <p className="mb-1 px-3 text-xs font-medium text-ink-500">{group.label}</p>}
            {group.items.map((item) => (
              <NavRow key={item.to} item={item} onClick={onClose} tall />
            ))}
          </div>
        ))}

        <div className="mt-4 border-t border-line pt-4">
          <button
            type="button"
            onClick={logout}
            className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-red-700 transition-colors hover:bg-red-50"
          >
            <Icon name="logout" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
