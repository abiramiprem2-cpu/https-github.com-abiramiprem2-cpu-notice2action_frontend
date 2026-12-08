import { NavLink } from 'react-router-dom';
import { MOBILE_BOTTOM_TABS } from '@/routes/routeConfig';
import { NavIcon } from './NavIcon';

/**
 * Mobile-only bottom navigation bar matching Android's AppBottomBar.
 */
export function MobileBottomNav() {
  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95"
    >
      <ul className="grid grid-cols-5 px-1.5 py-1.5">
        {MOBILE_BOTTOM_TABS.map((tab) => (
          <li key={tab.to} className="min-w-0">
            <NavLink
              to={tab.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] transition-colors ${
                  isActive
                    ? 'font-bold text-blue-600 dark:text-blue-400'
                    : 'font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-blue-100 dark:bg-blue-950/70' : ''
                    }`}
                  >
                    <NavIcon icon={tab.icon} size={17} />
                  </span>
                  <span className="max-w-full truncate">{tab.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
