import { NavLink } from 'react-router-dom';
import Icon from '../common/Icon';
import { MOBILE_TABS } from './navItems';

const tab = (active) =>
  `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] leading-4 tracking-[0.01em] transition-opacity active:opacity-60 ${
    active ? 'font-semibold text-lake-700' : 'font-medium text-ink-700'
  }`;

// Four fixed tabs plus "Menu", which opens the drawer with every module.
export default function MobileBottomNav({ onMenuClick, menuOpen }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 bar bar-bottom pb-[env(safe-area-inset-bottom)]">
      <div className="flex h-14 items-stretch">
        {MOBILE_TABS.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => tab(isActive && !menuOpen)}>
            <Icon name={item.icon} size={24} />
            <span className="max-w-full truncate px-0.5">{item.label}</span>
          </NavLink>
        ))}
        <button type="button" onClick={onMenuClick} className={tab(menuOpen)} aria-expanded={menuOpen}>
          <Icon name="menu" size={24} />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}
