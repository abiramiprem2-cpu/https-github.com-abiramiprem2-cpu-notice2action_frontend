import {
  Bell,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  DailyAiBriefingCard,
  DashboardCharts,
  RecentActivitySection,
  RecentDocumentsSection,
  StatCard,
  UpcomingTasksSection,
} from '@/components/dashboard';
import { Avatar, Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from '@/components/ui';
import { useAuth } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import type { ActionTask, NoticeDocument } from '@/types';
import { getTimeOfDayGreeting } from '@/utils';

interface MemberDashboardViewProps {
  documents: NoticeDocument[];
  tasks: ActionTask[];
  isRefreshing: boolean;
  onRefresh: () => void;
  onToggleTaskStatus: (taskId: string) => void;
}

export function MemberDashboardView({
  documents,
  tasks,
  isRefreshing,
  onRefresh,
  onToggleTaskStatus,
}: MemberDashboardViewProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const pendingTasks = tasks.filter((t) => t.status.toLowerCase() !== 'completed');
  const completedTasks = tasks.filter((t) => t.status.toLowerCase() === 'completed');
  const highPriorityCount = pendingTasks.filter(
    (t) => t.priority.toLowerCase() === 'high'
  ).length;
  const lockedDocsCount = documents.filter((d) => d.is_locked).length;
  const completionPct = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6 animate-n2a-scale">
      <PageHeader
        eyebrow="Workspace Overview"
        title={`${getTimeOfDayGreeting()}, ${user?.name || 'User'}`}
        description="Your next step, without the guesswork."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />}
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Camera size={14} />}
              onClick={() => navigate(ROUTES.SCAN)}
            >
              Scan Document
            </Button>
            <Button
              variant="subtle"
              size="sm"
              leftIcon={<Upload size={14} />}
              onClick={() => navigate(ROUTES.UPLOAD)}
            >
              Upload
            </Button>
          </div>
        }
      />

      {/* Real KPI Stat Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Documents Processed"
          value={documents.length}
          helperText={
            lockedDocsCount > 0
              ? `${lockedDocsCount} protected with PIN`
              : 'Uploaded & analyzed circulars'
          }
          icon={<FileText size={18} />}
          accent="blue"
          onClick={() => navigate(ROUTES.DOCUMENTS)}
        />
        <StatCard
          label="Upcoming Actions"
          value={pendingTasks.length}
          helperText={
            highPriorityCount > 0
              ? `${highPriorityCount} high priority remaining`
              : 'No urgent overdue actions'
          }
          icon={<Clock size={18} />}
          accent={highPriorityCount > 0 ? 'red' : 'amber'}
          onClick={() => navigate(ROUTES.TASKS)}
        />
        <StatCard
          label="Completed Tasks"
          value={completedTasks.length}
          helperText={`${completionPct}% resolution across ${tasks.length} total`}
          icon={<CheckCircle2 size={18} />}
          accent="emerald"
          onClick={() => navigate(ROUTES.TASKS)}
        />
        <StatCard
          label="Schedule & Alerts"
          value={pendingTasks.length}
          helperText="View deadline calendar & reminders"
          icon={<Calendar size={18} />}
          accent="indigo"
          onClick={() => navigate(ROUTES.CALENDAR)}
        />
      </section>

      {/* AI Briefing + Profile & Quick Capture Panel */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <DailyAiBriefingCard documents={documents} tasks={tasks} />
        </div>

        <Card className="flex flex-col justify-between lg:col-span-4">
          <CardHeader>
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={user?.name || 'User'} imagePath={user?.image_path} size="md" />
              <div className="min-w-0">
                <CardTitle className="truncate">{user?.name}</CardTitle>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Bell size={14} />}
                onClick={() => navigate(ROUTES.REMINDERS)}
              >
                Reminders
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Calendar size={14} />}
                onClick={() => navigate(ROUTES.CALENDAR)}
              >
                Calendar
              </Button>
            </div>
            <Button
              variant="subtle"
              size="sm"
              fullWidth
              onClick={() => navigate(ROUTES.PROFILE)}
            >
              Manage Profile &amp; Security
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Live Analytics Charts */}
      <DashboardCharts documents={documents} tasks={tasks} />

      {/* Recent Documents & Upcoming Tasks */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <RecentDocumentsSection documents={documents} tasks={tasks} />
        </div>
        <div className="xl:col-span-5">
          <UpcomingTasksSection
            tasks={tasks}
            hasDocuments={documents.length > 0}
            onToggleTaskStatus={onToggleTaskStatus}
          />
        </div>
      </section>

      {/* Chronological Activity */}
      <RecentActivitySection documents={documents} tasks={tasks} />
    </div>
  );
}
