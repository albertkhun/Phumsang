import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Logo from '../common/Logo';
import Icon from '../common/Icon';
import { NAV_GROUPS, ACCOUNT_ITEMS } from './navItems';

const rowBase = 'flex w-full items-center gap-2.5 rounded px-2.5 text-left text-sm transition-colors duration-100 active:bg-wash-200';
const rowIdle = 'text-ink-700 hover:bg-wash-200 hover:text-ink-900';

// A menu row: in the sidebar, and in the phone menu (tall).
export function NavRow({ item, onClick, tall = false }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClick}
      className={({ isActive }) =>
        `${rowBase} ${tall ? 'h-12 text-base' : 'h-9'} ${isActive ? 'bg-lake-100 font-semibold text-lake-800' : rowIdle}`
      }
    >
      <Icon name={item.icon} size={20} />
      <span className="truncate">{item.label}</span>
    </NavLink>
  );
}

export function LogoutRow({ tall = false }) {
  const { logout } = useAuth();
  return (
    <button type="button" onClick={logout} className={`${rowBase} ${tall ? 'h-12 text-base' : 'h-9'} ${rowIdle}`}>
      <Icon name="logout" size={20} />
      Log out
    </button>
  );
}

export function NavGroup({ group, children }) {
  return (
    <div className="mt-5 first:mt-0">
      {group.label && <p className="mb-1 px-2.5 text-xs font-medium text-ink-500">{group.label}</p>}
      <div className="flex flex-col gap-px">{children}</div>
    </div>
  );
}

export default function DesktopSidebar({ children }) {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen">
      <a href="#main" className="btn-primary sr-only !absolute left-2 top-2 z-50 focus:not-sr-only focus:px-3">
        Skip to content
      </a>
      <aside className="sticky top-0 flex h-screen w-[228px] shrink-0 flex-col border-r border-wash-200 bg-wash-100">
        <div className="flex h-16 shrink-0 items-center px-5">
          <Link to="/dashboard" aria-label="Phumsang admin dashboard">
            <Logo size="sm" suffix="Admin" />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-2" aria-label="Main">
          {NAV_GROUPS.map((group, i) => (
            <NavGroup key={group.label || i} group={group}>
              {group.items.map((item) => (
                <NavRow key={item.to} item={item} />
              ))}
            </NavGroup>
          ))}
        </nav>

        <div className="shrink-0 border-t border-wash-200 px-2.5 py-2.5">
          <div className="px-2.5 pb-2 pt-1">
            <p className="truncate text-sm font-semibold text-ink-900">{user?.fullName || 'Admin'}</p>
            <p className="truncate text-xs text-ink-500">{user?.email}</p>
          </div>
          {ACCOUNT_ITEMS.map((item) => (
            <NavRow key={item.to} item={item} />
          ))}
          <LogoutRow />
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
