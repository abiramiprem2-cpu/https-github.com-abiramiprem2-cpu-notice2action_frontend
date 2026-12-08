import { Bell, Menu, Mic, Monitor, Moon, Search, Sun, Upload } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Button } from '@/components/ui';
import { useAuth, useTheme } from '@/hooks';
import { ROUTES, resolveRouteTitle } from '@/routes/routeConfig';

interface NavbarProps {
  onOpenMobileMenu: () => void;
  onOpenVoiceAssistant?: () => void;
  onOpenSearch?: () => void;
}

export function Navbar({
  onOpenMobileMenu,
  onOpenVoiceAssistant,
  onOpenSearch,
}: NavbarProps) {
  const { user } = useAuth();
  const { mode, cycleMode } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const pageTitle = resolveRouteTitle(pathname);
  const ThemeIcon = mode === 'dark' ? Moon : mode === 'system' ? Monitor : Sun;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Notice2Action Workspace
          </p>
          <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-slate-50">
            {pageTitle}
          </h2>
        </div>
      </div>

      {/* Desktop / Tablet Search & Quick Actions */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => (onOpenSearch ? onOpenSearch() : navigate(ROUTES.DOCUMENTS))}
          aria-label="Search notices and tasks"
          className="hidden h-9 w-56 items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-400 transition hover:border-slate-300 hover:bg-white md:flex dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-slate-600 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Search size={14} />
            Search notices &amp; tasks...
          </span>
          <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 shadow-2xs dark:bg-slate-900">
            /
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => (onOpenSearch ? onOpenSearch() : navigate(ROUTES.DOCUMENTS))}
          aria-label="Search workspace"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Search size={17} />
        </button>

        <Button
          variant="subtle"
          size="sm"
          leftIcon={<Upload size={14} />}
          onClick={() => navigate(ROUTES.UPLOAD)}
          className="hidden sm:inline-flex"
        >
          Upload
        </Button>

        <button
          type="button"
          onClick={() =>
            onOpenVoiceAssistant
              ? onOpenVoiceAssistant()
              : navigate(ROUTES.AI_ASSISTANT)
          }
          aria-label="AI Voice Assistant"
          title="Open Notice2Action AI & Voice Assistant"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-400 dark:hover:bg-blue-900/70 cursor-pointer"
        >
          <Mic size={17} />
        </button>

        <button
          type="button"
          onClick={() => navigate(ROUTES.REMINDERS)}
          aria-label="Reminders"
          title="Reminders"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Bell size={18} />
        </button>

        <button
          type="button"
          onClick={cycleMode}
          aria-label={`Theme mode: ${mode}`}
          title={`Theme: ${mode} (click to switch)`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ThemeIcon size={18} />
        </button>

        <button
          type="button"
          onClick={() => navigate(ROUTES.PROFILE)}
          aria-label="Open profile"
          className="ml-0.5 rounded-full transition hover:opacity-90 cursor-pointer"
        >
          <Avatar
            key={user?.image_path || user?.name || 'nav-avatar'}
            name={user?.name || 'User'}
            imagePath={user?.image_path}
            size="sm"
          />
        </button>
      </div>
    </header>
  );
}
