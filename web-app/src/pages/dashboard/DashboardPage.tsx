import { AlertTriangle, RefreshCw } from 'lucide-react';
import { DashboardLoadingSkeleton } from '@/components/dashboard';
import { Button, Card, CardContent } from '@/components/ui';
import { useDashboardData } from '@/hooks';
import { MemberDashboardView } from './MemberDashboardView';

/**
 * Single-user Workspace Dashboard backed by live PHP/MySQL APIs.
 */
export function DashboardPage() {
  const { documents, tasks, isLoading, isRefreshing, error, refetch, toggleTaskStatus } =
    useDashboardData();

  if (isLoading) {
    return <DashboardLoadingSkeleton />;
  }

  if (error && documents.length === 0 && tasks.length === 0) {
    return (
      <Card className="mx-auto max-w-lg border-red-200 dark:border-red-900/50 animate-n2a-scale">
        <CardContent className="mt-0 flex flex-col items-center py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <AlertTriangle size={24} />
          </span>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-50">
            Unable to Load Dashboard Data
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {error}
          </p>
          <Button
            className="mt-5"
            leftIcon={<RefreshCw size={15} />}
            onClick={refetch}
            isLoading={isRefreshing}
          >
            Retry Connection
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <MemberDashboardView
      documents={documents}
      tasks={tasks}
      isRefreshing={isRefreshing}
      onRefresh={refetch}
      onToggleTaskStatus={toggleTaskStatus}
    />
  );
}
