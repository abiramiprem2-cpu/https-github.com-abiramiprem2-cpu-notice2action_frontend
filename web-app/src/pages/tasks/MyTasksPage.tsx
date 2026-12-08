import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  Edit3,
  ListTodo,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SegmentedTabs,
  Select,
  SkeletonTableRow,
} from '@/components/ui';
import { useAuth, useDebouncedValue, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { taskService } from '@/services';
import type { ActionTask } from '@/types';

type TaskStatusFilter = 'all' | 'pending' | 'in_progress' | 'completed';
type TaskSortBy = 'recent' | 'priority' | 'title';

function priorityVariant(priority: string): 'danger' | 'warning' | 'success' {
  const low = priority.toLowerCase();
  if (low === 'high') return 'danger';
  if (low === 'medium') return 'warning';
  return 'success';
}

function priorityWeight(priority: string): number {
  const low = priority.toLowerCase();
  if (low === 'high') return 3;
  if (low === 'medium') return 2;
  return 1;
}

function statusBadge(status: string): { label: string; variant: 'success' | 'primary' | 'warning' } {
  const low = status.toLowerCase();
  if (low === 'completed') return { label: 'Completed', variant: 'success' };
  if (low === 'in_progress') return { label: 'In Progress', variant: 'primary' };
  return { label: 'Pending', variant: 'warning' };
}

export function MyTasksPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [tasks, setTasks] = useState<ActionTask[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebouncedValue(searchQuery, 180);
  const [statusTab, setStatusTab] = useState<TaskStatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<TaskSortBy>('recent');

  const [taskToDelete, setTaskToDelete] = useState<ActionTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadTasks = useCallback(
    async (silent = false) => {
      if (!userId) return;
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);
      try {
        const res = await taskService.fetchTasks(userId, silent);
        setTasks(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load tasks.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    if (!userId) return;
    let active = true;
    taskService
      .fetchTasks(userId)
      .then((res) => {
        if (!active) return;
        setTasks(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load tasks.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const counts = useMemo(() => {
    const pending = tasks.filter((t) => String(t.status).toLowerCase() === 'pending').length;
    const inProgress = tasks.filter((t) => String(t.status).toLowerCase() === 'in_progress').length;
    const completed = tasks.filter((t) => String(t.status).toLowerCase() === 'completed').length;
    return { all: tasks.length, pending, inProgress, completed };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const list = tasks.filter((t) => {
      const st = String(t.status || 'pending').toLowerCase();
      if (statusTab !== 'all' && st !== statusTab) return false;
      if (priorityFilter !== 'all' && String(t.priority).toLowerCase() !== priorityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'priority') {
      return [...list].sort((a, b) => priorityWeight(b.priority) - priorityWeight(a.priority));
    }
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [debouncedQuery, priorityFilter, sortBy, statusTab, tasks]);

  const handleToggleCompletion = async (task: ActionTask) => {
    const prevStatus = String(task.status || 'pending').toLowerCase();
    const nextStatus = prevStatus === 'completed' ? 'pending' : 'completed';

    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item))
    );

    try {
      await taskService.updateTaskStatus(task.id, nextStatus);
      toast.success(
        nextStatus === 'completed'
          ? `Completed "${task.title}"`
          : `Reopened "${task.title}"`
      );
    } catch (err) {
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? { ...item, status: prevStatus } : item))
      );
      toast.error(err instanceof Error ? err.message : 'Unable to update task status');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!taskToDelete) return;
    setIsDeleting(true);
    try {
      await taskService.deleteTask(taskToDelete.id);
      setTasks((prev) => prev.filter((item) => item.id !== taskToDelete.id));
      toast.success(`Deleted "${taskToDelete.title}"`);
      setTaskToDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete task');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Action Management"
        title="My Tasks"
        description={`${counts.pending + counts.inProgress} active tasks • ${counts.completed} completed`}
        backTo={ROUTES.DASHBOARD}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              isLoading={isRefreshing}
              onClick={() => void loadTasks(true)}
            >
              Sync
            </Button>
            <Button
              size="sm"
              leftIcon={<Plus size={15} />}
              onClick={() => navigate(ROUTES.TASK_NEW)}
            >
              Add Task
            </Button>
          </div>
        }
      />

      {/* Filter & Search Toolbar */}
      <Card>
        <CardContent className="mt-0 space-y-3.5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                aria-label="Search tasks"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks by title, category, or description..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear task search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                containerClassName="w-36"
              >
                <option value="all">All Priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="normal">Normal / Low</option>
              </Select>

              <Select
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as TaskSortBy)}
                containerClassName="w-36"
              >
                <option value="recent">Sort: Recent</option>
                <option value="priority">Sort: Priority</option>
                <option value="title">Sort: A–Z</option>
              </Select>
            </div>
          </div>

          <SegmentedTabs<TaskStatusFilter>
            value={statusTab}
            onChange={setStatusTab}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'pending', label: 'Pending', count: counts.pending },
              { value: 'in_progress', label: 'In Progress', count: counts.inProgress },
              { value: 'completed', label: 'Completed', count: counts.completed },
            ]}
          />
        </CardContent>
      </Card>

      {/* Task List */}
      {isLoading ? (
        <Card padding="none">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <SkeletonTableRow />
            <SkeletonTableRow />
            <SkeletonTableRow />
          </div>
        </Card>
      ) : error ? (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardContent className="mt-0 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-red-700 dark:text-red-400">
                Could not load tasks
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">{error}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadTasks(false)}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<ListTodo size={28} />}
          title={tasks.length === 0 ? 'No Tasks Created Yet' : 'No Matching Tasks Found'}
          description={
            tasks.length === 0
              ? 'Upload or scan a notice to extract deadlines automatically, or add a task manually.'
              : 'No tasks match your current status, priority, or search filters.'
          }
          action={
            tasks.length === 0 ? (
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button leftIcon={<Upload size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
                  Upload Notice
                </Button>
                <Button
                  variant="outline"
                  leftIcon={<Plus size={15} />}
                  onClick={() => navigate(ROUTES.TASK_NEW)}
                >
                  Add Task Manually
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery('');
                  setStatusTab('all');
                  setPriorityFilter('all');
                }}
              >
                Reset Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const isCompleted = String(task.status).toLowerCase() === 'completed';
            const badge = statusBadge(task.status || 'pending');

            return (
              <Card
                key={task.id}
                variant="interactive"
                onClick={() => navigate(`/tasks/${encodeURIComponent(task.id)}`)}
                className={isCompleted ? 'opacity-80' : ''}
              >
                <CardContent className="mt-0 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleToggleCompletion(task);
                      }}
                      aria-label={
                        isCompleted
                          ? `Mark "${task.title}" pending`
                          : `Mark "${task.title}" completed`
                      }
                      className={`mt-0.5 flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        isCompleted
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white hover:border-blue-500 dark:border-slate-600 dark:bg-slate-800'
                      }`}
                    >
                      {isCompleted && <Check size={13} />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`truncate text-sm font-bold ${
                            isCompleted
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </h3>
                        <Badge variant={priorityVariant(task.priority)}>{task.priority}</Badge>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>

                      {task.description && (
                        <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-300">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Calendar size={12} />
                          {task.dateTime || 'No deadline set'}
                        </span>
                        {task.category && <span>• {task.category}</span>}
                        {Array.isArray(task.checklist) && task.checklist.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            • <CheckSquare size={12} />
                            {task.checklist.length} checklist steps
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-end gap-1.5 sm:shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Edit3 size={14} />}
                      onClick={() => navigate(`/tasks/${encodeURIComponent(task.id)}/edit`)}
                    >
                      Edit
                    </Button>
                    <button
                      type="button"
                      onClick={() => setTaskToDelete(task)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => void handleDeleteConfirm()}
        isLoading={isDeleting}
        title="Delete Task?"
        description={`Are you sure you want to delete "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        variant="danger"
      />
    </div>
  );
}
