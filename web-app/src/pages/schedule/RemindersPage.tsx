import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Clock,
  FileText,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  SegmentedTabs,
  Select,
  Switch,
} from '@/components/ui';
import { useAuth, useDocumentCapture, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService, reminderService, taskService } from '@/services';
import { isDocumentDeleted } from '@/services/documentService';
import type { ReminderItem } from '@/types';
import {
  buildScheduledTimeLabel,
  getReminderSettings,
  getUserReminders,
  isReminderDeleted,
  markReminderDeleted,
  saveUserReminders,
  upsertTaskReminder,
} from '@/utils';

type ReminderTab = 'upcoming' | 'past' | 'all';

const PRESET_OPTIONS = [
  'Exact reminder time',
  '1 day before (9:00 AM)',
  '2 hours before',
  'Day of deadline (8:30 AM)',
  '3 days before (9:00 AM)',
];

function getDefaultDateTimeLocalValue(): string {
  const dt = new Date(Date.now() + 2 * 60 * 1000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function triggerWebNotification(title: string, body: string): void {
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}

export function RemindersPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { analysisDraft } = useDocumentCapture();
  const userId = user?.id ?? 0;

  const [reminders, setReminders] = useState<ReminderItem[]>(() => getUserReminders(userId));
  const [activeTab, setActiveTab] = useState<ReminderTab>('upcoming');
  const [isSyncing, setIsSyncing] = useState(false);

  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () =>
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported'
  );

  // Add Reminder Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDeadline, setNewDeadline] = useState(() => getDefaultDateTimeLocalValue());
  const [newPreset, setNewPreset] = useState(PRESET_OPTIONS[0]);
  const [titleError, setTitleError] = useState('');

  // Delete Confirmation State
  const [reminderToDelete, setReminderToDelete] = useState<ReminderItem | null>(null);
  const testTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (testTimerRef.current !== null) {
        window.clearTimeout(testTimerRef.current);
        testTimerRef.current = null;
      }
    };
  }, []);

  // Reconcile local reminders against live backend documents & tasks
  useEffect(() => {
    if (!userId) return;
    let active = true;

    Promise.all([taskService.fetchTasks(userId), documentService.fetchDocuments(userId)])
      .then(([tasks, docs]) => {
        if (!active) return;

        const activeDocTitleSet = new Set(
          docs.map((d) => d.document_title?.trim().toLowerCase()).filter(Boolean)
        );
        const draftTitle = analysisDraft?.documentTitle?.trim().toLowerCase();
        if (draftTitle) activeDocTitleSet.add(draftTitle);

        const nonDocumentSources = new Set([
          '',
          'custom reminder',
          'custom schedule',
          'notice2action voice',
          'my tasks',
        ]);

        const existing = getUserReminders(userId);
        // Remove any orphaned reminders left behind from previously deleted documents
        let nextList = existing.filter((r) => {
          const src = (r.sourceDocument || '').trim().toLowerCase();
          return nonDocumentSources.has(src) || activeDocTitleSet.has(src);
        });
        let changed = nextList.length !== existing.length;

        tasks.forEach((t) => {
          const isCompleted = String(t.status).toLowerCase() === 'completed';
          const sourceDoc = t.documentTitle || t.category || 'My Tasks';
          if (t.documentTitle && isDocumentDeleted(userId, { document_title: t.documentTitle })) {
            return;
          }
          if (
            isReminderDeleted(userId, {
              taskId: t.id,
              title: t.title,
              sourceDocument: sourceDoc,
            })
          ) {
            return;
          }
          const hasRealDeadline =
            Boolean(t.dateTime?.trim()) &&
            !/refer notice/i.test(t.dateTime) &&
            !/upcoming/i.test(t.dateTime);
          if (
            !isCompleted &&
            hasRealDeadline &&
            !nextList.some(
              (r) => r.taskId === t.id || r.title.toLowerCase() === t.title.toLowerCase()
            )
          ) {
            nextList.push({
              id: crypto.randomUUID(),
              taskId: t.id,
              userId: String(userId),
              title: t.title,
              scheduledTime: buildScheduledTimeLabel(t.dateTime, getReminderSettings().defaultTimingPreset),
              deadline: t.dateTime,
              initialEnabled: true,
              status: 'active',
              isPast: false,
              sourceDocument: sourceDoc,
              timingPreset: getReminderSettings().defaultTimingPreset,
            });
            changed = true;
          }
        });

        // Ensure every live uploaded document has at least one reminder (unless manually deleted)
        docs.forEach((doc) => {
          const docTitle = doc.document_title?.trim();
          if (!docTitle) return;
          const docKey = docTitle.toLowerCase();
          const hasReminderForDoc = nextList.some(
            (r) => (r.sourceDocument || '').trim().toLowerCase() === docKey
          );
          if (hasReminderForDoc) return;

          const firstAction = doc.actions?.[0];
          const reminderTitle = firstAction?.title?.trim() || `Review ${docTitle}`;
          if (
            isReminderDeleted(userId, {
              taskId: firstAction?.id,
              title: reminderTitle,
              sourceDocument: docTitle,
            })
          ) {
            return;
          }
          const deadline =
            firstAction?.dateTime?.trim() ||
            doc.primary_deadline?.trim() ||
            'No deadline in file';
          const hasRealDeadline = deadline !== 'No deadline in file';
          const preset = hasRealDeadline
            ? getReminderSettings().defaultTimingPreset
            : 'Follow-up alert';

          nextList = [
            {
              id: crypto.randomUUID(),
              taskId: firstAction?.id || `doc_rem_${crypto.randomUUID()}`,
              userId: String(userId),
              title: reminderTitle,
              scheduledTime: buildScheduledTimeLabel(deadline, preset),
              deadline,
              initialEnabled: true,
              status: 'active',
              isPast: false,
              sourceDocument: docTitle,
              timingPreset: preset,
            },
            ...nextList,
          ];
          changed = true;
        });

        if (changed) {
          saveUserReminders(userId, nextList);
          setReminders(nextList);
        }
      })
      .catch(() => {
        // Offline/network errors preserve local reminders cleanly
      });

    return () => {
      active = false;
    };
  }, [userId, analysisDraft?.documentTitle]);

  const counts = useMemo(() => {
    const upcoming = reminders.filter((r) => !r.isPast && r.status !== 'completed').length;
    const past = reminders.filter((r) => r.isPast || r.status === 'completed').length;
    const activeCount = reminders.filter((r) => r.initialEnabled && r.status === 'active').length;
    return { all: reminders.length, upcoming, past, activeCount };
  }, [reminders]);

  const displayedReminders = useMemo(() => {
    if (activeTab === 'upcoming') {
      return reminders.filter((r) => !r.isPast && r.status !== 'completed');
    }
    if (activeTab === 'past') {
      return reminders.filter((r) => r.isPast || r.status === 'completed');
    }
    return reminders;
  }, [activeTab, reminders]);

  const syncWithServer = async (listToSync: ReminderItem[], showToast = false) => {
    if (!userId || listToSync.length === 0) return;
    setIsSyncing(true);
    try {
      await reminderService.syncReminders(userId, listToSync);
      if (showToast) toast.success('Reminders synced with backend database');
    } catch (err) {
      if (showToast) {
        toast.error(err instanceof Error ? err.message : 'Failed to sync reminders');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.info('Desktop browser notifications are unavailable in this environment.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      toast.success('Browser reminder alerts enabled');
      triggerWebNotification('Notice2Action Alerts Ready', 'You will receive deadline reminders here.');
    } else {
      toast.warning('Browser notifications remain blocked or dismissed.');
    }
  };

  const handleToggleReminder = async (item: ReminderItem, enabled: boolean) => {
    const nextList = reminders.map((r) =>
      r.id === item.id
        ? { ...r, initialEnabled: enabled, status: enabled ? 'active' : 'cancelled' }
        : r
    );
    setReminders(nextList);
    saveUserReminders(userId, nextList);
    await syncWithServer(nextList);
    toast.info(enabled ? `Reminder active for "${item.title}"` : `Reminder paused for "${item.title}"`);
  };

  const handleCreateReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setTitleError('Please enter a reminder title.');
      return;
    }
    if (!userId) return;

    setTitleError('');
    const formattedInput = newDeadline.trim().replace('T', ' • ');
    const { reminders: nextList } = upsertTaskReminder(userId, {
      taskId: crypto.randomUUID(),
      title: newTitle.trim(),
      deadline: formattedInput || getDefaultDateTimeLocalValue().replace('T', ' • '),
      sourceDocument: 'Custom Reminder',
      timingPreset: newPreset,
      enabled: true,
    });

    setReminders(nextList);
    setAddModalOpen(false);
    setNewTitle('');
    setNewDeadline(getDefaultDateTimeLocalValue());
    await syncWithServer(nextList, true);
  };

  const handleQuickTestAlert = () => {
    toast.info('Test alert scheduled in 5 seconds...');
    if (testTimerRef.current !== null) {
      window.clearTimeout(testTimerRef.current);
    }
    testTimerRef.current = window.setTimeout(() => {
      testTimerRef.current = null;
      toast.success('Smart Reminder Alert: Sample deadline reminder test!', 'Notice2Action');
      triggerWebNotification('Notice2Action Test Reminder', 'Your 5-second test alert fired successfully.');
    }, 5000);
  };

  const handleDeleteConfirm = async () => {
    if (!reminderToDelete) return;
    markReminderDeleted(userId, reminderToDelete);
    const markedDeleted = reminders.map((r) =>
      r.id === reminderToDelete.id ? { ...r, status: 'deleted', initialEnabled: false } : r
    );
    await syncWithServer(markedDeleted);

    const remaining = reminders.filter((r) => r.id !== reminderToDelete.id);
    setReminders(remaining);
    saveUserReminders(userId, remaining);
    toast.success(`Removed reminder "${reminderToDelete.title}"`);
    setReminderToDelete(null);
  };

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Deadline Alerts"
        title="Reminders"
        description={`${counts.all} scheduled • ${counts.activeCount} active reminders synced to backend`}
        backTo={ROUTES.DASHBOARD}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              isLoading={isSyncing}
              disabled={reminders.length === 0}
              onClick={() => void syncWithServer(reminders, true)}
            >
              Sync Now
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Settings size={14} />}
              onClick={() => navigate(ROUTES.REMINDER_SETTINGS)}
            >
              Settings
            </Button>
            <Button
              size="sm"
              leftIcon={<Plus size={15} />}
              onClick={() => setAddModalOpen(true)}
            >
              Add Reminder
            </Button>
          </div>
        }
      />

      {/* Browser Notification Permission Banner */}
      {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/40">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Browser Notifications Are {notifPermission === 'denied' ? 'Blocked' : 'Not Enabled'}
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Allow browser notifications to receive desktop deadline alerts while Notice2Action is open.
              </p>
            </div>
          </div>
          {notifPermission === 'default' && (
            <Button size="sm" onClick={() => void handleRequestNotifications()}>
              Enable Browser Alerts
            </Button>
          )}
        </div>
      )}

      {reminders.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs<ReminderTab>
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'upcoming', label: 'Upcoming', count: counts.upcoming },
              { value: 'past', label: 'Past / Done', count: counts.past },
              { value: 'all', label: 'All', count: counts.all },
            ]}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Note: Backend syncs reminder state via MySQL upsert; reminder edits persist in this browser.
          </p>
        </div>
      )}

      {displayedReminders.length === 0 ? (
        <EmptyState
          icon={<Bell size={28} />}
          title={reminders.length === 0 ? 'No Reminders Scheduled' : 'No Reminders in This View'}
          description={
            reminders.length === 0
              ? 'Upload a notice or add a custom deadline alert to stay ahead of upcoming due dates.'
              : 'Switch tabs or add a new reminder schedule.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button leftIcon={<Upload size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
                Upload Notice
              </Button>
              <Button
                variant="outline"
                leftIcon={<Plus size={15} />}
                onClick={() => setAddModalOpen(true)}
              >
                Add Custom Reminder
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedReminders.map((item) => (
            <Card key={item.id} className={!item.initialEnabled ? 'opacity-75' : ''}>
              <CardContent className="mt-0 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        item.initialEnabled
                          ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400'
                          : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                      }`}
                    >
                      {item.initialEnabled ? <BellRing size={17} /> : <BellOff size={17} />}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Alert: {item.scheduledTime}
                      </p>
                    </div>
                  </div>

                  <Switch
                    checked={item.initialEnabled}
                    onChange={(val) => void handleToggleReminder(item, val)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="primary">
                    <FileText size={11} className="mr-1" />
                    {item.sourceDocument}
                  </Badge>
                  <Badge variant="warning">
                    <Clock size={11} className="mr-1" />
                    {item.timingPreset}
                  </Badge>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Deadline: <strong className="text-slate-700 dark:text-slate-200">{item.deadline}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReminderToDelete(item)}
                    aria-label={`Delete reminder ${item.title}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Smart Reminder Modal */}
      <Dialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Smart Deadline Reminder"
        subtitle="Schedule a reminder alert and sync it with your Notice2Action account."
      >
        <form onSubmit={(e) => void handleCreateReminder(e)} className="space-y-4">
          <Input
            label="Task / Notice Title"
            placeholder="e.g. Submit Exam Application"
            value={newTitle}
            onChange={(e) => {
              setNewTitle(e.target.value);
              if (titleError) setTitleError('');
            }}
            error={titleError || undefined}
            required
          />
          <Input
            label="Reminder Date & Time"
            type="datetime-local"
            value={newDeadline}
            onChange={(e) => setNewDeadline(e.target.value)}
            required
          />
          <Select
            label="Alert Timing Preset"
            value={newPreset}
            onChange={(e) => setNewPreset(e.target.value)}
          >
            {PRESET_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={handleQuickTestAlert}>
              Test Alert (5s)
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Save &amp; Sync
              </Button>
            </div>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(reminderToDelete)}
        onClose={() => setReminderToDelete(null)}
        onConfirm={() => void handleDeleteConfirm()}
        title="Delete Reminder?"
        description={`Remove the reminder alert for "${reminderToDelete?.title}"?`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
