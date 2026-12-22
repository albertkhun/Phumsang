import { NavLink } from 'react-router-dom';
import Icon from '../common/Icon';
import { MOBILE_TABS } from './navItems';

const tab = (active) =>
  `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
    active ? 'font-medium text-lake-800' : 'text-ink-500'
  }`;

// Four fixed tabs plus "Menu", which opens the drawer with every module.
export default function MobileBottomNav({ onMenuClick, menuOpen }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-16 items-stretch justify-around px-1">
        {MOBILE_TABS.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => tab(isActive)}>
            <Icon name={item.icon} size={22} />
            <span className="max-w-full truncate px-0.5">{item.label}</span>
          </NavLink>
        ))}
        <button type="button" onClick={onMenuClick} className={tab(menuOpen)} aria-expanded={menuOpen} aria-label="All modules">
          <Icon name="apps" size={22} />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}
