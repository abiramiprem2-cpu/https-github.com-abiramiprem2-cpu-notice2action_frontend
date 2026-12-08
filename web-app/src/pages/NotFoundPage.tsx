import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';
import { ROUTES } from '@/routes/routeConfig';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
        Error 404
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-slate-50">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500 dark:text-slate-400">
        The workspace screen you requested does not exist or has moved.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link to={ROUTES.DASHBOARD}>
          <Button variant="primary">Go to Dashboard</Button>
        </Link>
        <Link to={ROUTES.DESIGN_SYSTEM}>
          <Button variant="outline">View Design System</Button>
        </Link>
      </div>
    </div>
  );
}
