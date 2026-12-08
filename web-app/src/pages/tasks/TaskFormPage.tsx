import { useEffect, useState, type FormEvent } from 'react';
import { Bell, Calendar, Check, Plus, X, Zap } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  CardContent,
  Input,
  PageHeader,
  Select,
  SkeletonCard,
  Textarea,
} from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { taskService } from '@/services';
import { syncRemindersBestEffort, upsertTaskReminder } from '@/utils';

const DATE_PRESETS = [
  'Tomorrow • 9:00 AM',
  '20 Dec 2026 • 5:00 PM',
  '25 Dec 2026 • 10:00 AM',
  '31 Dec 2026 • 5:00 PM',
];

const REMINDER_PRESETS = [
  '1 day before (9:00 AM)',
  'Same day morning (8:30 AM)',
  'Evening before (6:00 PM)',
  '1 hour before',
  'At event time',
  'No reminder',
];

const CATEGORIES = ['General', 'Academic', 'Finance', 'Examination', 'Meeting', 'Project'];

export function TaskFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [isLoadingInitial, setIsLoadingInitial] = useState(Boolean(isEditMode && userId));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateTime, setDateTime] = useState('Tomorrow • 9:00 AM');
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('High');
  const [status, setStatus] = useState<'pending' | 'in_progress' | 'completed'>('pending');
  const [category, setCategory] = useState('Academic');
  const [checklist, setChecklist] = useState<string[]>([
    'Review notice document',
    'Complete required steps',
  ]);
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [reminderPreset, setReminderPreset] = useState(REMINDER_PRESETS[0]);

  const [errors, setErrors] = useState<{ title?: string; dateTime?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isEditMode || !id || !userId) return;
    let active = true;

    taskService
      .fetchTasks(userId)
      .then((tasks) => {
        if (!active) return;
        const decodedId = decodeURIComponent(id);
        const existing = tasks.find((t) => t.id === decodedId);
        if (existing) {
          setTitle(existing.title);
          setDescription(existing.description || '');
          setDateTime(existing.dateTime || 'Tomorrow • 9:00 AM');
          const p = String(existing.priority).toLowerCase();
          setPriority(p === 'high' ? 'High' : p === 'medium' ? 'Medium' : 'Low');
          const st = String(existing.status).toLowerCase();
          setStatus(
            st === 'completed' ? 'completed' : st === 'in_progress' ? 'in_progress' : 'pending'
          );
          setCategory(existing.category || 'Academic');
          setChecklist(
            Array.isArray(existing.checklist) && existing.checklist.length > 0
              ? existing.checklist
              : ['Review notice document', 'Complete required steps']
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : 'Unable to load existing task.');
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEditMode, toast, userId]);

  const handleAddChecklistItem = () => {
    const clean = newChecklistItem.trim();
    if (!clean) return;
    setChecklist((prev) => [...prev, clean]);
    setNewChecklistItem('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: { title?: string; dateTime?: string } = {};
    if (!title.trim()) nextErrors.title = 'Task title is required.';
    if (!dateTime.trim()) nextErrors.dateTime = 'Due date and time are required.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    if (!userId) {
      toast.error('Please sign in to save tasks.');
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    const taskId = isEditMode && id ? decodeURIComponent(id) : crypto.randomUUID();

    try {
      await taskService.saveTask({
        id: taskId,
        user_id: userId,
        title: title.trim(),
        description: description.trim() || 'Custom workspace action item.',
        dateTime: dateTime.trim(),
        priority,
        status,
        category,
        checklist,
      });

      if (reminderPreset !== 'No reminder') {
        const { reminders } = upsertTaskReminder(userId, {
          taskId,
          title: title.trim(),
          deadline: dateTime.trim(),
          sourceDocument: 'My Tasks',
          timingPreset: reminderPreset,
          enabled: status !== 'completed',
        });
        await syncRemindersBestEffort(userId, reminders);
      }

      toast.success(isEditMode ? 'Task updated successfully' : 'Task created & synced');
      navigate(isEditMode ? `/tasks/${encodeURIComponent(taskId)}` : ROUTES.TASKS, {
        replace: true,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save task');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingInitial) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Action Management"
        title={isEditMode ? 'Edit Task' : 'Create Task'}
        description="Configure task details, priority level, checklist steps, and reminder schedule."
        backTo={isEditMode && id ? `/tasks/${encodeURIComponent(id)}` : ROUTES.TASKS}
      />

      <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardContent className="mt-0 space-y-4">
              <Input
                label="Task Title"
                placeholder="e.g. Pay semester examination fee"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
                }}
                error={errors.title}
                required
              />

              <Textarea
                label="Description"
                rows={4}
                placeholder="Enter instructions, required office, portal link, or reference number..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as 'pending' | 'in_progress' | 'completed')
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </Select>
              </div>

              {/* Priority Segmented Selector matching Android EditTaskScreen */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
                  Select Priority
                </label>
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(['High', 'Medium', 'Low'] as const).map((p) => {
                    const active = priority === p;
                    const activeClasses =
                      p === 'High'
                        ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                        : p === 'Medium'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300';
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? `${activeClasses} shadow-xs`
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {p === 'High' && <Zap size={13} />}
                        {p}
                      </button>
                    );
                  })}
                </div>
                {priority === 'High' && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    High importance tasks appear highlighted across your Dashboard &amp; Deadlines feed.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Checklist Editor */}
          <Card>
            <CardContent className="mt-0 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Sub-Task Action Checklist
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Break down this task into checkable steps.
                </p>
              </div>

              <div className="space-y-2">
                {checklist.map((item, idx) => (
                  <div
                    key={`${item}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setChecklist((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                      }
                      aria-label={`Remove step ${item}`}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Input
                  placeholder="Add checklist item..."
                  value={newChecklistItem}
                  onChange={(e) => setNewChecklistItem(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddChecklistItem();
                    }
                  }}
                  containerClassName="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  leftIcon={<Plus size={14} />}
                  onClick={handleAddChecklistItem}
                >
                  Add
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Due Date & Reminder Schedule */}
        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardContent className="mt-0 space-y-4">
              <div className="flex items-center gap-2">
                <Calendar size={17} className="text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Due Date &amp; Time
                </h3>
              </div>

              <Input
                label="Due Date & Time"
                placeholder="e.g. 20 Dec 2026 • 5:00 PM"
                value={dateTime}
                onChange={(e) => {
                  setDateTime(e.target.value);
                  if (errors.dateTime) setErrors((p) => ({ ...p, dateTime: undefined }));
                }}
                error={errors.dateTime}
                required
              />

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Quick Date Presets
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DATE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDateTime(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        dateTime === preset
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="mt-0 space-y-3.5">
              <div className="flex items-center gap-2">
                <Bell size={17} className="text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Reminder Schedule
                </h3>
              </div>

              <Select
                label="Alert Timing"
                value={reminderPreset}
                onChange={(e) => setReminderPreset(e.target.value)}
              >
                {REMINDER_PRESETS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
            </CardContent>
          </Card>

          <Button
            type="submit"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            leftIcon={!isSubmitting ? <Check size={17} /> : undefined}
          >
            {isEditMode ? 'Update Task' : 'Save Task'}
          </Button>
        </div>
      </form>
    </div>
  );
}
