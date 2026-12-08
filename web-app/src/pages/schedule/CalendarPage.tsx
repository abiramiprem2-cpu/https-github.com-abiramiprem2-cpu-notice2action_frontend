import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Plus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  SkeletonCard,
} from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService, taskService } from '@/services';
import type { ActionTask, NoticeDocument, ReminderItem } from '@/types';
import { getUserReminders } from '@/utils';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

interface CalendarEventItem {
  id: string;
  kind: 'task' | 'document' | 'reminder';
  title: string;
  subtitle: string;
  timeText: string;
  route: string;
  dateKey: string | null;
}

function tryExtractDateKey(rawText?: string): string | null {
  if (!rawText) return null;
  const clean = rawText.split('•')[0]?.trim() || rawText.trim();
  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2020) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
}

function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function CalendarPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [today] = useState(() => new Date());
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const [tasks, setTasks] = useState<ActionTask[]>([]);
  const [documents, setDocuments] = useState<NoticeDocument[]>([]);
  const [reminders] = useState<ReminderItem[]>(() => getUserReminders(userId));
  const [isLoading, setIsLoading] = useState(Boolean(userId));

  useEffect(() => {
    if (!userId) return;
    let active = true;

    Promise.all([taskService.fetchTasks(userId), documentService.fetchDocuments(userId)])
      .then(([tasksRes, docsRes]) => {
        if (!active) return;
        setTasks(tasksRes);
        setDocuments(docsRes);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : 'Unable to load calendar events.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast, userId]);

  const allEvents = useMemo<CalendarEventItem[]>(() => {
    const list: CalendarEventItem[] = [];

    tasks.forEach((t) => {
      const timePart = t.dateTime?.includes('•') ? t.dateTime.split('•')[1]?.trim() : 'Deadline';
      list.push({
        id: `task-${t.id}`,
        kind: 'task',
        title: t.title,
        subtitle: `${t.category || 'Action Item'} • ${t.priority} Priority (${t.status})`,
        timeText: timePart || 'Scheduled',
        route: `/tasks/${encodeURIComponent(t.id)}`,
        dateKey: tryExtractDateKey(t.dateTime),
      });
    });

    documents.forEach((d, idx) => {
      list.push({
        id: `doc-${d.id ?? idx}`,
        kind: 'document',
        title: d.document_title,
        subtitle: `${d.issuing_authority || 'Official Notice'} • Notice Deadline`,
        timeText: d.primary_deadline || 'Deadline',
        route: `/documents/${d.id ?? idx + 1}`,
        dateKey: tryExtractDateKey(d.primary_deadline),
      });
    });

    reminders
      .filter((r) => r.initialEnabled && r.status === 'active')
      .forEach((r) => {
        list.push({
          id: `rem-${r.id}`,
          kind: 'reminder',
          title: r.title,
          subtitle: `${r.sourceDocument} • Alert Reminder`,
          timeText: r.scheduledTime,
          route: ROUTES.REMINDERS,
          dateKey: tryExtractDateKey(r.deadline),
        });
      });

    return list;
  }, [documents, reminders, tasks]);

  const eventsByDateKey = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    allEvents.forEach((ev) => {
      if (!ev.dateKey) return;
      const existing = map.get(ev.dateKey) || [];
      existing.push(ev);
      map.set(ev.dateKey, existing);
    });
    return map;
  }, [allEvents]);

  const flexibleEvents = useMemo(
    () => allEvents.filter((ev) => ev.dateKey === null),
    [allEvents]
  );

  const selectedKey = formatDateKey(viewYear, viewMonth, selectedDay);
  const selectedDayEvents = eventsByDateKey.get(selectedKey) || [];

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDay(1);
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDay(1);
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDay(now.getDate());
  };

  const monthEventCount = Array.from(eventsByDateKey.entries())
    .filter(([key]) => key.startsWith(`${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`))
    .reduce((sum, [, items]) => sum + items.length, 0);

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Schedule"
        title="Calendar"
        description="Monthly view of task deadlines, notice cut-off dates, and scheduled reminder alerts."
        backTo={ROUTES.DASHBOARD}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleJumpToday}>
              Today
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

      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SkeletonCard />
          </div>
          <div className="lg:col-span-5">
            <SkeletonCard />
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card>
              <CardContent className="mt-0 space-y-5">
                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handlePrevMonth}
                    aria-label="Previous month"
                  >
                    <ChevronLeft size={16} />
                  </Button>
                  <div className="text-center">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
                      {MONTH_NAMES[viewMonth]} {viewYear}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {monthEventCount} scheduled event{monthEventCount === 1 ? '' : 's'} this month
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleNextMonth}
                    aria-label="Next month"
                  >
                    <ChevronRight size={16} />
                  </Button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center">
                  {WEEKDAYS.map((wd) => (
                    <span
                      key={wd}
                      className="py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase"
                    >
                      {wd}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: firstDayOffset }).map((_, i) => (
                    <div key={`empty-${i}`} className="h-12" />
                  ))}
                  {Array.from({ length: daysInMonth }, (_, idx) => idx + 1).map((day) => {
                    const key = formatDateKey(viewYear, viewMonth, day);
                    const dayItems = eventsByDateKey.get(key) || [];
                    const isSelected = day === selectedDay;
                    const isToday =
                      viewYear === today.getFullYear() &&
                      viewMonth === today.getMonth() &&
                      day === today.getDate();

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`flex h-12 flex-col items-center justify-center rounded-xl border text-sm transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-600 font-bold text-white shadow-xs'
                            : isToday
                              ? 'border-blue-300 bg-blue-50/70 font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                              : 'border-transparent text-slate-800 hover:border-slate-200 hover:bg-slate-50 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <span>{day}</span>
                        {dayItems.length > 0 && (
                          <span
                            className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-white' : 'bg-amber-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardContent className="mt-0 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Selected Date
                    </p>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                      {selectedDay} {MONTH_NAMES[viewMonth]} {viewYear}
                    </h3>
                  </div>
                  <Badge variant="primary">{selectedDayEvents.length} Events</Badge>
                </div>

                {selectedDayEvents.length === 0 ? (
                  <EmptyState
                    icon={<CalendarIcon size={22} />}
                    title="No dated events on this day"
                    description="Pick another highlighted day or add a new task for this date."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {selectedDayEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => navigate(ev.route)}
                        className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition-colors hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            ev.kind === 'document'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : ev.kind === 'reminder'
                                ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                                : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {ev.kind === 'document' ? (
                            <FileText size={16} />
                          ) : ev.kind === 'reminder' ? (
                            <Bell size={16} />
                          ) : (
                            <Clock size={16} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                            {ev.title}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {ev.timeText} • {ev.subtitle}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {flexibleEvents.length > 0 && (
              <Card>
                <CardContent className="mt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Relative / Other Deadlines
                    </h3>
                    <Badge variant="neutral">{flexibleEvents.length}</Badge>
                  </div>
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {flexibleEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => navigate(ev.route)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-800 dark:text-slate-200">
                            {ev.title}
                          </p>
                          <p className="truncate text-slate-500 dark:text-slate-400">
                            {ev.timeText}
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold text-blue-600 dark:text-blue-400">
                          View
                        </span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
