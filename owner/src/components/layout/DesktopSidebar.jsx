import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Logo from '../common/Logo';
import Icon from '../common/Icon';
import ProTag from '../common/ProTag';
import usePlan from '../../hooks/usePlan';
import { NAV_GROUPS, ACCOUNT_ITEMS } from './navItems';
import { GUEST_SITE_URL } from '../../utils/format';

const rowBase = 'flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors';

function NavRow({ item }) {
  const { user } = useAuth();
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `${rowBase} ${
          isActive
            ? 'bg-sand-100 font-medium text-ink-900 shadow-[inset_0_0_0_1px_rgb(25_28_29/0.06)]'
            : 'text-ink-700 hover:bg-sand-100/70 hover:text-ink-900'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon name={item.icon} className={isActive ? 'text-lake-800' : 'text-ink-500'} />
          <span className="truncate">{item.label}</span>
          {item.pro && user?.plan !== 'pro' && <ProTag />}
        </>
      )}
    </NavLink>
  );
}

export default function DesktopSidebar({ children }) {
  const { user, logout } = useAuth();
  const { canAddHomestay } = usePlan();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-line bg-white">
        <div className="flex h-16 shrink-0 items-center border-b border-line px-5">
          <Link to="/dashboard" aria-label="Phumsang owner portal">
            <Logo suffix={user?.plan === 'pro' ? 'Pro owner' : 'Owner'} />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-4" aria-label="Main">
          {NAV_GROUPS.map((group, i) => (
            <div key={group.label || i} className={i > 0 ? 'mt-6' : ''}>
              {group.label && <p className="mb-2 px-3 text-xs font-medium text-ink-500">{group.label}</p>}
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <NavRow key={item.to} item={item} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-line px-3 py-4">
          <Link to="/homestays/new" className="btn-secondary mb-4 w-full">
            <Icon name="add" />
            Add homestay
            {!canAddHomestay && <ProTag />}
          </Link>
          <div className="flex flex-col gap-0.5">
            {ACCOUNT_ITEMS.filter((item) => item.to !== '/notifications').map((item) => (
              <NavRow key={item.to} item={item} />
            ))}
            <a href={GUEST_SITE_URL} className={`${rowBase} text-ink-700 hover:bg-sand-100/70 hover:text-ink-900`}>
              <Icon name="arrow_back" className="text-ink-500" />
              Back to Phumsang
            </a>
            <button
              type="button"
              onClick={logout}
              className={`${rowBase} w-full text-left text-ink-700 hover:bg-red-50 hover:text-red-700`}
            >
              <Icon name="logout" className="text-ink-500" />
              Log out
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 bg-sand-50">{children}</main>
    </div>
  );
}
