import {
  ArrowRight,
  BellRing,
  Calendar,
  CheckCircle2,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  Plus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CapturePipelineStepper } from '@/components/documents/CapturePipelineStepper';
import { Badge, Button, Card, CardContent, EmptyState, PageHeader } from '@/components/ui';
import { useDocumentCapture } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';

function priorityVariant(priority: string): 'danger' | 'warning' | 'success' {
  const low = priority.toLowerCase();
  if (low === 'high') return 'danger';
  if (low === 'medium') return 'warning';
  return 'success';
}

export function UpcomingActionsPage() {
  const navigate = useNavigate();
  const { analysisDraft, savedActions, savedDocumentId, resetCapture } = useDocumentCapture();

  const tasks =
    savedActions.length > 0
      ? savedActions
      : (analysisDraft?.actions.filter((a) => a.isConfirmed) ?? []);

  if (!analysisDraft && tasks.length === 0) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader
          eyebrow="Deadlines & Sync"
          title="Upcoming Actions"
          description="Confirmed notice action items synced to your tasks and reminders."
          backTo={ROUTES.DASHBOARD}
        />
        <EmptyState
          icon={<Calendar size={26} />}
          title="No newly confirmed actions yet"
          description="Upload or scan a notice to generate and sync deadlines."
          action={
            <Button leftIcon={<Plus size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
              Upload Notice
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Deadlines & Notifications"
        title="Upcoming Actions"
        description="Your notice record, tasks, and smart reminders have been saved to your workspace."
        backTo={ROUTES.DASHBOARD}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus size={15} />}
            onClick={() => {
              resetCapture();
              navigate(ROUTES.UPLOAD);
            }}
          >
            Analyze Another Notice
          </Button>
        }
      />

      <CapturePipelineStepper activeStep="upcoming" />

      {/* Sync Confirmation Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <p className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
              {tasks.length} action{tasks.length === 1 ? '' : 's'} active &amp; synced to schedule
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              Source: {analysisDraft?.documentTitle || 'Notice Document'}
              {savedDocumentId ? ` • Record #${savedDocumentId}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="success">
            <BellRing size={11} className="mr-1" />
            Smart Reminders Set
          </Badge>
        </div>
      </div>

      {/* Confirmed Action Cards with Date Badges (matching TaskScreens.kt UpcomingActionsScreen) */}
      <div className="grid gap-3 sm:grid-cols-2">
        {tasks.map((task) => {
          const timeText = task.dateTime.includes('•')
            ? task.dateTime.split('•')[1]?.trim() || '5:00 PM'
            : '5:00 PM';

          return (
            <Card key={task.id}>
              <CardContent className="mt-0 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    <span className="text-base leading-none font-extrabold">{task.dateNum}</span>
                    <span className="mt-0.5 text-[9px] font-bold tracking-wider uppercase">
                      {task.dateMonth}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {timeText} • {task.daysLeft}
                    </p>
                    <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                      {analysisDraft?.documentTitle || task.documentTitle}
                    </p>
                  </div>
                </div>

                <Badge variant={priorityVariant(task.priorityText)}>{task.priorityText}</Badge>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Destination Links */}
      <div className="grid gap-3 pt-2 sm:grid-cols-3">
        <Button
          variant="outline"
          leftIcon={<FileCheck2 size={15} />}
          onClick={() => navigate(ROUTES.TASKS)}
        >
          Open My Tasks
        </Button>
        <Button
          variant="outline"
          leftIcon={<FolderOpen size={15} />}
          onClick={() =>
            navigate(savedDocumentId ? `/documents/${savedDocumentId}` : ROUTES.DOCUMENTS)
          }
        >
          View Saved Notice
        </Button>
        <Button
          leftIcon={<LayoutDashboard size={15} />}
          rightIcon={<ArrowRight size={15} />}
          onClick={() => {
            resetCapture();
            navigate(ROUTES.DASHBOARD);
          }}
        >
          Return to Dashboard
        </Button>
      </div>
    </div>
  );
}
