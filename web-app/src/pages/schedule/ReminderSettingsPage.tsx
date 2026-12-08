import { useEffect, useRef, useState } from 'react';
import { Bell, Calendar, Check, Info, Play, Volume2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  PageHeader,
  Switch,
} from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import {
  getReminderSettings,
  saveReminderSettings,
  syncRemindersBestEffort,
  upsertTaskReminder,
} from '@/utils';

const DEFAULT_PRESETS = [
  'On the due day (8:30 AM)',
  '1 day before (9:00 AM)',
  '3 days before (9:00 AM)',
  '7 days before (9:00 AM)',
];

function playNotificationBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      void ctx.close().catch(() => undefined);
    };
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio context block
  }
}

export function ReminderSettingsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const initialSettings = getReminderSettings();
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    initialSettings.notificationsEnabled
  );
  const [soundEnabled, setSoundEnabled] = useState(initialSettings.soundEnabled);
  const [defaultPreset, setDefaultPreset] = useState(initialSettings.defaultTimingPreset);

  const [customTitle, setCustomTitle] = useState('Custom Scheduled Reminder');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customTime, setCustomTime] = useState('09:00');
  const [isSavingCustom, setIsSavingCustom] = useState(false);
  const scheduledTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = scheduledTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
  }, []);

  const fireTestAlert = (delayMs: number) => {
    const trigger = () => {
      if (soundEnabled) playNotificationBeep();
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification('Notice2Action Reminder Test', {
          body: 'This is how your deadline reminder alerts will appear.',
        });
      }
      toast.success('Reminder alert triggered successfully', 'Test Notification');
    };

    if (delayMs === 0) {
      trigger();
    } else {
      toast.info(`Reminder alert scheduled in ${Math.round(delayMs / 1000)} seconds...`);
      const timerId = window.setTimeout(trigger, delayMs);
      scheduledTimersRef.current.push(timerId);
    }
  };

  const handleScheduleCustomReminder = async () => {
    if (!userId) return;
    if (!customTitle.trim()) {
      toast.error('Please enter a reminder title.');
      return;
    }
    if (!customDate) {
      toast.error('Please choose a reminder date.');
      return;
    }
    setIsSavingCustom(true);
    const formattedDate = `${customDate} • ${customTime}`;
    try {
      const { reminders } = upsertTaskReminder(userId, {
        taskId: crypto.randomUUID(),
        title: customTitle.trim() || 'Custom Scheduled Reminder',
        deadline: formattedDate,
        sourceDocument: 'Custom Schedule',
        timingPreset: 'Custom Local Time',
        enabled: true,
      });
      await syncRemindersBestEffort(userId, reminders);
      toast.success(`Custom reminder scheduled for ${formattedDate}`);
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handleSaveSettings = () => {
    saveReminderSettings({
      notificationsEnabled,
      soundEnabled,
      defaultTimingPreset: defaultPreset,
    });
    toast.success('Reminder & notification preferences saved');
    navigate(ROUTES.REMINDERS);
  };

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Alert Configuration"
        title="Reminder Settings"
        description="Configure default alert presets, custom schedules, audio chimes, and browser notifications."
        backTo={ROUTES.REMINDERS}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardContent className="mt-0 space-y-4">
              <div className="flex items-center gap-2.5">
                <Bell size={18} className="text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Notification Preferences
                </h3>
              </div>

              <Switch
                checked={notificationsEnabled}
                onChange={setNotificationsEnabled}
                label="Allow Deadline Notifications"
                description="Enable in-app toasts and desktop browser alert banners."
              />

              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <Switch
                  checked={soundEnabled}
                  onChange={setSoundEnabled}
                  label="Notification Chime Sound"
                  description="Play a gentle Web Audio chime when reminder alerts trigger."
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="mt-0 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Default Reminder Preset
              </h3>
              <div className="space-y-2">
                {DEFAULT_PRESETS.map((preset) => {
                  const selected = defaultPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDefaultPreset(preset)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 font-semibold text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <span>{preset}</span>
                      {selected && <Check size={16} />}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardContent className="mt-0 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Calendar size={17} className="text-blue-600 dark:text-blue-400" />
                  Custom Schedule
                </span>
                <Badge variant="primary">Quick Add</Badge>
              </div>

              <Input
                label="Reminder Title"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="date"
                  label="Date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                />
                <Input
                  type="time"
                  label="Time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                />
              </div>

              <Button
                fullWidth
                isLoading={isSavingCustom}
                onClick={() => void handleScheduleCustomReminder()}
              >
                Schedule &amp; Sync Reminder
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="mt-0 space-y-3">
              <div className="flex items-center gap-2">
                <Volume2 size={17} className="text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Test Notification Delivery
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Play size={14} />}
                  onClick={() => fireTestAlert(0)}
                >
                  Test Now
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Play size={14} />}
                  onClick={() => fireTestAlert(5000)}
                >
                  Test in 5s
                </Button>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
                <Info size={15} className="mt-0.5 shrink-0" />
                <span>
                  Reminder time and extracted notice deadline are tracked independently so you receive advance warning before due dates.
                </span>
              </div>
            </CardContent>
          </Card>

          <Button
            size="lg"
            fullWidth
            leftIcon={<Check size={17} />}
            onClick={handleSaveSettings}
          >
            Save Reminder Settings
          </Button>
        </div>
      </div>
    </div>
  );
}
