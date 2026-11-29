import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Icon from '../common/Icon';
import ProTag from '../common/ProTag';
import usePlan from '../../hooks/usePlan';
import { NAV_GROUPS, ACCOUNT_ITEMS } from './navItems';
import { GUEST_SITE_URL } from '../../utils/format';

export default function MobileMoreDrawer({ open, onClose }) {
  const { user, logout } = useAuth();
  const { canAddHomestay } = usePlan();

  if (!open) return null;

  const row = 'flex h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors';

  return (
    <div className="fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 animate-fade bg-ink-900/40" onClick={onClose} />
      <div className="relative max-h-[85vh] w-full animate-rise overflow-y-auto rounded-t-2xl bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink-300" />
        <div className="mb-4 flex items-center justify-between px-3">
          <p className="text-sm font-medium text-ink-900">{user?.fullName || user?.phone}</p>
          <button type="button" onClick={onClose} className="btn-ghost -mr-3 h-9 px-3" aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>

        <Link to="/homestays/new" onClick={onClose} className="btn-secondary mb-4 w-full">
          <Icon name="add" />
          Add homestay
          {!canAddHomestay && <ProTag />}
        </Link>

        {[...NAV_GROUPS, { label: 'Account', items: ACCOUNT_ITEMS }].map((group, i) => (
          <div key={group.label || i} className={i > 0 ? 'mt-4' : ''}>
            {group.label && <p className="mb-1 px-3 text-xs font-medium text-ink-500">{group.label}</p>}
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `${row} ${isActive ? 'bg-sand-100 font-medium text-ink-900' : 'text-ink-700 hover:bg-sand-100'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon name={item.icon} className={isActive ? 'text-lake-800' : 'text-ink-500'} />
                    {item.label}
                    {item.pro && user?.plan !== 'pro' && <ProTag />}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}

        <div className="mt-4 border-t border-line pt-4">
          <a href={GUEST_SITE_URL} className={`${row} text-ink-700 hover:bg-sand-100`}>
            <Icon name="arrow_back" className="text-ink-500" />
            Back to PhumdhiX
          </a>
          <button type="button" onClick={logout} className={`${row} w-full text-left text-red-700 hover:bg-red-50`}>
            <Icon name="logout" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
