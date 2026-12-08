import { ChevronLeft, ChevronRight, LogOut, Plus, X } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { Avatar, Button } from '@/components/ui';
import { useAuth } from '@/hooks';
import { ROUTES, SIDEBAR_NAV_GROUPS } from '@/routes/routeConfig';
import { NavIcon } from './NavIcon';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onRequestLogout: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onRequestLogout,
}: SidebarProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const displayName = user?.name?.trim() || 'Workspace User';
  const displaySubtext = user?.email?.trim() || 'Personal Workspace';

  const visibleNavGroups = SIDEBAR_NAV_GROUPS.filter((group) => group.items.length > 0);

  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900">
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div
          className={`flex items-center ${
            isCollapsed ? 'justify-center' : 'justify-between px-1.5'
          } pb-4`}
        >
          <button
            type="button"
            onClick={() => {
              navigate(ROUTES.DASHBOARD);
              onCloseMobile();
            }}
            className="cursor-pointer text-left"
          >
            <BrandLogo size="sm" showWordmark={!isCollapsed} />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:inline-flex dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-5">
          <Button
            variant="primary"
            size={isCollapsed ? 'icon' : 'md'}
            fullWidth={!isCollapsed}
            leftIcon={<Plus size={16} />}
            onClick={() => {
              navigate(ROUTES.UPLOAD);
              onCloseMobile();
            }}
            title="New Notice"
            className={isCollapsed ? 'mx-auto flex' : ''}
          >
            {!isCollapsed && 'New Notice'}
          </Button>
        </div>

        <nav aria-label="Primary Sidebar Navigation" className="space-y-5">
          {visibleNavGroups.map((group) => (
            <div key={group.title}>
              {!isCollapsed && (
                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.title}
                </p>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onCloseMobile}
                      title={isCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors ${
                          isCollapsed ? 'justify-center' : ''
                        } ${
                          isActive
                            ? 'bg-blue-50 font-semibold text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                        }`
                      }
                    >
                      <NavIcon icon={item.icon} size={18} />
                      {!isCollapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
        {!isCollapsed ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={() => {
                navigate(ROUTES.PROFILE);
                onCloseMobile();
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
            >
              <Avatar
                key={user?.image_path || displayName}
                name={displayName}
                imagePath={user?.image_path}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {displaySubtext}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onRequestLogout}
              aria-label="Logout"
              title="Logout"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(ROUTES.PROFILE)}
              title={displayName}
              className="cursor-pointer"
            >
              <Avatar
                key={user?.image_path || displayName}
                name={displayName}
                imagePath={user?.image_path}
                size="sm"
              />
            </button>
            <button
              type="button"
              onClick={onRequestLogout}
              aria-label="Logout"
              title="Logout"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-slate-200/80 transition-[width] duration-200 lg:block dark:border-slate-800 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-n2a-fade"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 shadow-2xl animate-n2a-drawer dark:border-slate-800">
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
