import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  Check,
  Download,
  Edit3,
  FileText,
  ListTodo,
  Share2,
  Trash2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Select,
  SkeletonCard,
} from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService, taskService } from '@/services';
import type { ActionTask, NoticeDocument } from '@/types';
import {
  buildScheduledTimeLabel,
  downloadIcsCalendarFile,
  formatTaskShareSummary,
  getStoredItem,
  isTaskReminderActive,
  openGoogleCalendarEvent,
  setStoredItem,
  shareViaBrowserOrClipboard,
  syncRemindersBestEffort,
  toggleReminderForTask,
} from '@/utils';

const CHECKLIST_STATE_PREFIX = 'notice2action_task_checklist_';

function priorityVariant(priority: string): 'danger' | 'warning' | 'success' {
  const low = priority.toLowerCase();
  if (low === 'high') return 'danger';
  if (low === 'medium') return 'warning';
  return 'success';
}

export function TaskDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [task, setTask] = useState<ActionTask | null>(null);
  const [linkedDoc, setLinkedDoc] = useState<NoticeDocument | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const [checkedIndices, setCheckedIndices] = useState<number[]>([]);
  const [reminderActive, setReminderActive] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    Promise.all([taskService.fetchTasks(userId), documentService.fetchDocuments(userId)])
      .then(([tasksRes, docsRes]) => {
        if (!active) return;
        const decodedId = id ? decodeURIComponent(id) : '';
        const foundTask = tasksRes.find((t) => t.id === decodedId) || tasksRes[0] || null;
        setTask(foundTask);

        if (foundTask) {
          const matchingDoc =
            docsRes.find((doc) => (doc.actions || []).some((a) => a.id === foundTask.id)) ||
            null;
          setLinkedDoc(matchingDoc);
          setReminderActive(isTaskReminderActive(userId, foundTask.title));
          const savedChecks = getStoredItem<number[]>(
            `${CHECKLIST_STATE_PREFIX}${foundTask.id}`,
            []
          );
          setCheckedIndices(Array.isArray(savedChecks) ? savedChecks : []);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch task details.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, userId]);

  const checklistItems = useMemo(() => {
    if (task?.checklist && task.checklist.length > 0) return task.checklist;
    return [
      'Review notice instructions carefully',
      'Prepare required supporting records',
      'Complete task before due date & time',
    ];
  }, [task]);

  const handleToggleChecklistItem = (index: number) => {
    if (!task) return;
    setCheckedIndices((prev) => {
      const next = prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index];
      setStoredItem(`${CHECKLIST_STATE_PREFIX}${task.id}`, next);
      return next;
    });
  };

  const handleStatusChange = async (nextStatus: 'pending' | 'in_progress' | 'completed') => {
    if (!task) return;
    const prevStatus = task.status;
    setIsUpdatingStatus(true);
    setTask((prev) => (prev ? { ...prev, status: nextStatus } : prev));
    try {
      await taskService.updateTaskStatus(task.id, nextStatus);
      toast.success(`Task marked ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      setTask((prev) => (prev ? { ...prev, status: prevStatus } : prev));
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleToggleReminder = async () => {
    if (!task || !userId) return;
    const res = toggleReminderForTask(userId, {
      taskId: task.id,
      title: task.title,
      deadline: task.dateTime,
      sourceDocument: linkedDoc?.document_title || task.documentTitle || 'My Tasks',
    });
    setReminderActive(res.active);
    await syncRemindersBestEffort(userId, res.reminders);
    toast.success(res.active ? 'Smart reminder activated' : 'Reminder paused');
  };

  const handleShareTask = async () => {
    if (!task) return;
    const summary = formatTaskShareSummary(task);
    const result = await shareViaBrowserOrClipboard({
      title: task.title,
      text: summary,
      url: window.location.href,
    });
    toast.success(result === 'shared' ? 'Task shared' : 'Task summary copied to clipboard');
  };

  const handleDeleteTask = async () => {
    if (!task) return;
    setIsDeleting(true);
    try {
      await taskService.deleteTask(task.id);
      toast.success(`Deleted "${task.title}"`);
      navigate(ROUTES.TASKS, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete task');
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader eyebrow="Action Management" title="Task Details" backTo={ROUTES.TASKS} />
        <EmptyState
          icon={<ListTodo size={26} />}
          title={error ? 'Unable to load task' : 'Task Not Found'}
          description={error || 'Select a task from My Tasks or upload a notice to create tasks.'}
          action={<Button onClick={() => navigate(ROUTES.TASKS)}>Back to My Tasks</Button>}
        />
      </div>
    );
  }

  const isCompleted = String(task.status).toLowerCase() === 'completed';
  const doneCount = checklistItems.filter((_, idx) => checkedIndices.includes(idx)).length;
  const pct = checklistItems.length > 0 ? Math.round((doneCount / checklistItems.length) * 100) : 0;

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Action Management"
        title="Task Details"
        description="Checklist progress, reminder status, calendar export, and completion controls."
        backTo={ROUTES.TASKS}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Edit3 size={14} />}
              onClick={() => navigate(`/tasks/${encodeURIComponent(task.id)}/edit`)}
            >
              Edit
            </Button>
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 size={14} />}
              onClick={() => setDeleteDialogOpen(true)}
            >
              Delete
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Task Hero Card */}
          <Card>
            <CardContent className="mt-0 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={priorityVariant(task.priority)}>{task.priority} priority</Badge>
                  {task.category && <Badge variant="neutral">{task.category}</Badge>}
                </div>

                <Select
                  aria-label="Task status"
                  value={String(task.status || 'pending').toLowerCase()}
                  disabled={isUpdatingStatus}
                  onChange={(e) =>
                    void handleStatusChange(
                      e.target.value as 'pending' | 'in_progress' | 'completed'
                    )
                  }
                  containerClassName="w-36"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </Select>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                  {task.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {task.description || 'Action item extracted from workspace notice.'}
                </p>
              </div>

              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-start gap-2.5">
                  <Calendar size={17} className="mt-0.5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase">Deadline</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {task.dateTime || 'Not specified'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    {reminderActive ? (
                      <BellRing size={17} className="mt-0.5 text-blue-600 dark:text-blue-400" />
                    ) : (
                      <Bell size={17} className="mt-0.5 text-slate-400" />
                    )}
                    <div>
                      <p className="text-[11px] font-bold text-slate-400 uppercase">
                        Reminder Alert
                      </p>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {reminderActive
                          ? buildScheduledTimeLabel(task.dateTime)
                          : 'Reminder paused'}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void handleToggleReminder()}>
                    {reminderActive ? 'Pause' : 'Enable'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Interactive Checklist Card */}
          <Card>
            <CardContent className="mt-0 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Action Checklist
                </h3>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                  {doneCount} of {checklistItems.length}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="space-y-2 pt-1">
                {checklistItems.map((item, idx) => {
                  const checked = checkedIndices.includes(idx);
                  return (
                    <button
                      key={`${item}-${idx}`}
                      type="button"
                      onClick={() => handleToggleChecklistItem(idx)}
                      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          checked
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {checked && <Check size={12} />}
                      </span>
                      <span
                        className={`text-sm ${
                          checked
                            ? 'text-slate-400 line-through'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {item}
                      </span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Controls Column */}
        <div className="space-y-4 lg:col-span-5">
          {linkedDoc && (
            <Card
              variant="interactive"
              onClick={() => navigate(`/documents/${linkedDoc.id || 1}`)}
            >
              <CardContent className="mt-0 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                    <FileText size={18} />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Linked Source Notice
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {linkedDoc.document_title}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">Open</span>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="mt-0 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Calendar &amp; Sharing
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                <Button
                  variant="outline"
                  fullWidth
                  leftIcon={<Calendar size={15} />}
                  onClick={() =>
                    openGoogleCalendarEvent({
                      title: task.title,
                      description: task.description,
                      deadlineText: task.dateTime,
                    })
                  }
                >
                  Add to Google Calendar
                </Button>
                <Button
                  variant="outline"
                  fullWidth
                  leftIcon={<Download size={15} />}
                  onClick={() => {
                    downloadIcsCalendarFile({
                      title: task.title,
                      description: task.description,
                      deadlineText: task.dateTime,
                    });
                    toast.success('Calendar .ics downloaded');
                  }}
                >
                  Download .ics File
                </Button>
                <Button
                  variant="outline"
                  fullWidth
                  leftIcon={<Share2 size={15} />}
                  onClick={() => void handleShareTask()}
                >
                  Share Task Details
                </Button>
              </div>
            </CardContent>
          </Card>

          <Button
            size="lg"
            fullWidth
            isLoading={isUpdatingStatus}
            leftIcon={<Check size={17} />}
            onClick={() => void handleStatusChange(isCompleted ? 'pending' : 'completed')}
          >
            {isCompleted ? 'Mark as Pending' : 'Mark as Completed'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={() => void handleDeleteTask()}
        isLoading={isDeleting}
        title="Delete Task?"
        description={`Are you sure you want to permanently remove "${task.title}"?`}
        confirmLabel="Delete Task"
        variant="danger"
      />
    </div>
  );
}
