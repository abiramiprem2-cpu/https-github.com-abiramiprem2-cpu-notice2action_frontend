import { Calendar, Check, CheckCircle2, ChevronRight, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/ui';
import { ROUTES } from '@/routes/routeConfig';
import type { ActionTask } from '@/types';

interface UpcomingTasksSectionProps {
  tasks: ActionTask[];
  hasDocuments: boolean;
  onToggleTaskStatus: (taskId: string) => void;
  maxItems?: number;
}

export function UpcomingTasksSection({
  tasks,
  hasDocuments,
  onToggleTaskStatus,
  maxItems = 5,
}: UpcomingTasksSectionProps) {
  const navigate = useNavigate();
  const pendingTasks = tasks.filter((t) => t.status.toLowerCase() !== 'completed');
  const visibleTasks = pendingTasks.slice(0, maxItems);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Upcoming Deadlines</CardTitle>
          <CardDescription>
            {pendingTasks.length > 0
              ? `${pendingTasks.length} pending action${pendingTasks.length === 1 ? '' : 's'} remaining`
              : 'Zero pending deadlines'}
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.TASKS)}>
          View all
        </Button>
      </CardHeader>

      <CardContent>
        {visibleTasks.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 size={24} />}
            title={
              hasDocuments || tasks.length > 0
                ? 'All Tasks Completed!'
                : 'No Upcoming Deadlines'
            }
            description={
              hasDocuments || tasks.length > 0
                ? 'No pending actions. You are completely up to date.'
                : 'Upload or scan a document to extract deadlines and action items, or create a custom task.'
            }
            action={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={() => navigate(ROUTES.TASK_NEW)}
              >
                Create Task
              </Button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {visibleTasks.map((task) => {
              const priorityLower = task.priority.toLowerCase();
              const priorityVariant =
                priorityLower === 'high'
                  ? 'danger'
                  : priorityLower === 'low'
                  ? 'success'
                  : 'warning';
              const isCompleted = task.status.toLowerCase() === 'completed';

              return (
                <div
                  key={task.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 transition hover:border-blue-200 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-blue-800"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleTaskStatus(task.id)}
                      aria-label={`Mark ${task.title} as ${isCompleted ? 'pending' : 'completed'}`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition cursor-pointer ${
                        isCompleted
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white hover:border-blue-600 dark:border-slate-600 dark:bg-slate-800'
                      }`}
                    >
                      {isCompleted && <Check size={12} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(`/tasks/${task.id}`)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {task.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                        {task.description || task.category}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} />
                          {task.dateTime || 'Refer notice'}
                        </span>
                        <Badge variant={priorityVariant} dot>
                          {task.priority}
                        </Badge>
                      </div>
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label="Open task details"
                    onClick={() => navigate(`/tasks/${task.id}`)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
