import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { NAV_ITEMS, MOBILE_PRIMARY } from './navItems';

export default function MobileBottomNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  useEffect(() => setMoreOpen(false), [location.pathname]);

  const primary = NAV_ITEMS.filter((i) => MOBILE_PRIMARY.includes(i.to));
  const more = NAV_ITEMS.filter((i) => !MOBILE_PRIMARY.includes(i.to));
  const moreActive = more.some((i) => location.pathname.startsWith(i.to));

  const tab = (isActive) =>
    `flex flex-1 flex-col items-center gap-1 whitespace-nowrap px-1 py-3 text-[11px] font-medium ${
      isActive ? 'text-lake-700' : 'text-ink-500'
    }`;

  return (
    <>
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-ink-900/30" onClick={() => setMoreOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white px-4 pb-24 pt-4 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-500">More modules</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {more.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `rounded-xl px-3 py-3 text-sm font-medium ${isActive ? 'bg-lake-600 text-white' : 'bg-sand-100 text-ink-900'}`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-ink-500/10 pt-3">
              <p className="truncate text-xs text-ink-500">{user?.email}</p>
              <button onClick={logout} className="text-sm font-medium text-red-600">
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-ink-500/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="flex items-stretch justify-around">
          {primary.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => tab(isActive)}>
              {item.short}
            </NavLink>
          ))}
          <button type="button" onClick={() => setMoreOpen((o) => !o)} className={tab(moreOpen || moreActive)} aria-expanded={moreOpen}>
            More
          </button>
        </div>
      </nav>
    </>
  );
}
