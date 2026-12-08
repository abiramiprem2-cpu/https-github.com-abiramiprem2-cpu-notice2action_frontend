import { lazy, Suspense, useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { MobileBottomNav } from '@/components/navigation/MobileBottomNav';
import { Navbar } from '@/components/navigation/Navbar';
import { Sidebar } from '@/components/navigation/Sidebar';
import { ConfirmDialog } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { checkAndFireDueWebReminders } from '@/utils';

const CommandSearchModal = lazy(() =>
  import('@/components/navigation/CommandSearchModal').then((m) => ({
    default: m.CommandSearchModal,
  }))
);
const VoiceAssistantModal = lazy(() =>
  import('@/components/ai/VoiceAssistantModal').then((m) => ({
    default: m.VoiceAssistantModal,
  }))
);

/**
 * Primary responsive workspace shell (Desktop sidebar + sticky navbar, Tablet drawer, Mobile bottom bar).
 */
export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const { user, clearSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // Periodically check active scheduled reminders and fire browser/toast alerts when due
  useEffect(() => {
    const uid = user?.id ?? 0;
    if (!uid) return;
    const runCheck = () => {
      checkAndFireDueWebReminders(uid, (item) => {
        toast.info(`Reminder: ${item.title} (${item.scheduledTime})`, 'Deadline Alert');
      });
    };
    runCheck();
    const timer = window.setInterval(runCheck, 5000);
    return () => window.clearInterval(timer);
  }, [user?.id, toast]);

  // Global "/" or "Ctrl+K" / "Cmd+K" workspace search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (!isInput && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleConfirmLogout = () => {
    clearSession();
    setLogoutOpen(false);
    setMobileMenuOpen(false);
    toast.info('You have been logged out of your workspace.');
    navigate(ROUTES.LOGIN);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onRequestLogout={() => setLogoutOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <Navbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenVoiceAssistant={() => setVoiceOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      <MobileBottomNav />

      {searchOpen && (
        <Suspense fallback={null}>
          <CommandSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
      {voiceOpen && (
        <Suspense fallback={null}>
          <VoiceAssistantModal open={voiceOpen} onClose={() => setVoiceOpen(false)} />
        </Suspense>
      )}

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Logout of Notice2Action?"
        description="Are you sure you want to log out of your workspace account?"
        confirmLabel="Logout"
        variant="danger"
      />
    </div>
  );
}
