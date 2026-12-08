import type { ReactNode } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { Button, Card } from '@/components/ui';
import { useAuth } from '@/hooks';
import type { UserWorkspaceRole } from '@/types';
import { ROUTES } from './routeConfig';

function SessionLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950">
      <BrandLogo size="lg" />
      <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Loader2 size={15} className="animate-spin text-blue-600" />
        <span>Restoring workspace session...</span>
      </div>
    </div>
  );
}

/**
 * Guards workspace routes behind an authenticated user session.
 */
export function ProtectedRoute() {
  const { isAuthenticated, isRestoringSession } = useAuth();
  const location = useLocation();

  if (isRestoringSession) {
    return <SessionLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location }} />;
  }

  return <Outlet />;
}

/**
 * Redirects authenticated users away from public auth screens.
 */
export function PublicOnlyRoute() {
  const { isAuthenticated, isRestoringSession } = useAuth();

  if (isRestoringSession) {
    return <SessionLoader />;
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  return <Outlet />;
}

/**
 * Role-aware guard for role-restricted routes (e.g., Admin-only notice publishing).
 */
export function RoleRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserWorkspaceRole[];
  children: ReactNode;
}) {
  const { workspaceRole } = useAuth();
  const navigate = useNavigate();

  if (!allowedRoles.includes(workspaceRole)) {
    return (
      <Card padding="lg" className="mx-auto max-w-md text-center animate-n2a-scale">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
          <ShieldAlert size={24} />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-50">
          Admin Role Required
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Publishing notices to a group requires an Admin workspace role.
        </p>
        <Button className="mt-5" onClick={() => navigate(ROUTES.DASHBOARD)}>
          Return to Dashboard
        </Button>
      </Card>
    );
  }

  return <>{children}</>;
}

/**
 * Root path resolver matching Android's SplashScreen routing logic:
 * - Authenticated -> /dashboard
 * - Returning user (saved email or completed onboarding) -> /login
 * - First-time user -> /onboarding
 */
export function RootRedirect() {
  const { isAuthenticated, isRestoringSession, lastEmail, hasCompletedOnboarding } = useAuth();

  if (isRestoringSession) {
    return <SessionLoader />;
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  if (lastEmail || hasCompletedOnboarding) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  return <Navigate to={ROUTES.ONBOARDING} replace />;
}
