import { reminderService } from '@/services';
import { isDocumentDeleted } from '@/services/documentService';
import type { ReminderItem } from '@/types';
import { STORAGE_KEYS } from './constants';
import { getStoredItem, setStoredItem } from './storage';

const DELETED_REMINDERS_PREFIX = 'notice2action_deleted_reminders_';

interface DeletedRemindersRecord {
  ids: string[];
  taskIds: string[];
  matchKeys: string[];
}

function reminderMatchKey(title: string, sourceDocument: string): string {
  return `${sourceDocument.trim().toLowerCase()}::${title.trim().toLowerCase()}`;
}

function getDeletedRemindersRecord(userId: number): DeletedRemindersRecord {
  if (!userId || userId <= 0) return { ids: [], taskIds: [], matchKeys: [] };
  const raw = getStoredItem<DeletedRemindersRecord>(`${DELETED_REMINDERS_PREFIX}${userId}`, {
    ids: [],
    taskIds: [],
    matchKeys: [],
  });
  return {
    ids: Array.isArray(raw?.ids) ? raw.ids : [],
    taskIds: Array.isArray(raw?.taskIds) ? raw.taskIds : [],
    matchKeys: Array.isArray(raw?.matchKeys) ? raw.matchKeys : [],
  };
}

export function markReminderDeleted(
  userId: number,
  item: Pick<ReminderItem, 'id' | 'taskId' | 'title' | 'sourceDocument'>
): void {
  if (!userId || userId <= 0) return;
  const current = getDeletedRemindersRecord(userId);
  const nextIds = new Set(current.ids);
  const nextTaskIds = new Set(current.taskIds);
  const nextKeys = new Set(current.matchKeys);
  if (item.id?.trim()) nextIds.add(item.id.trim());
  if (item.taskId?.trim()) nextTaskIds.add(item.taskId.trim());
  if (item.title?.trim()) {
    nextKeys.add(reminderMatchKey(item.title, item.sourceDocument || 'Notice Document'));
  }
  setStoredItem(`${DELETED_REMINDERS_PREFIX}${userId}`, {
    ids: Array.from(nextIds),
    taskIds: Array.from(nextTaskIds),
    matchKeys: Array.from(nextKeys),
  });
}

export function unmarkReminderDeleted(
  userId: number,
  params: { taskId?: string; title?: string; sourceDocument?: string }
): void {
  if (!userId || userId <= 0) return;
  const current = getDeletedRemindersRecord(userId);
  const taskIdTrimmed = params.taskId?.trim() || '';
  const key =
    params.title?.trim()
      ? reminderMatchKey(params.title, params.sourceDocument || 'Notice Document')
      : '';
  const nextTaskIds = taskIdTrimmed ? current.taskIds.filter((id) => id !== taskIdTrimmed) : current.taskIds;
  const nextKeys = key ? current.matchKeys.filter((k) => k !== key) : current.matchKeys;
  if (nextTaskIds.length !== current.taskIds.length || nextKeys.length !== current.matchKeys.length) {
    setStoredItem(`${DELETED_REMINDERS_PREFIX}${userId}`, {
      ids: current.ids,
      taskIds: nextTaskIds,
      matchKeys: nextKeys,
    });
  }
}

export function isReminderDeleted(
  userId: number,
  params: { id?: string; taskId?: string; title?: string; sourceDocument?: string }
): boolean {
  if (!userId || userId <= 0) return false;
  if (params.sourceDocument && isDocumentDeleted(userId, { document_title: params.sourceDocument })) {
    return true;
  }
  const record = getDeletedRemindersRecord(userId);
  if (params.id && record.ids.includes(params.id.trim())) return true;
  if (params.taskId && record.taskIds.includes(params.taskId.trim())) return true;
  if (params.title) {
    const key = reminderMatchKey(params.title, params.sourceDocument || 'Notice Document');
    if (record.matchKeys.includes(key)) return true;
  }
  return false;
}

export interface ReminderSettings {
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  defaultTimingPreset: string;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  notificationsEnabled: true,
  soundEnabled: true,
  defaultTimingPreset: '1 day before (9:00 AM)',
};

function getRemindersKey(userId: number): string {
  return `${STORAGE_KEYS.REMINDERS_PREFIX}${userId}`;
}

export function getUserReminders(userId: number): ReminderItem[] {
  if (!userId || userId <= 0) return [];
  const items = getStoredItem<ReminderItem[]>(getRemindersKey(userId), []);
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item) =>
      item.id !== 'rem_init_1' &&
      item.id !== 'rem_init_2' &&
      item.status !== 'deleted' &&
      !isReminderDeleted(userId, {
        id: item.id,
        taskId: item.taskId,
        title: item.title,
        sourceDocument: item.sourceDocument,
      })
  );
}

export function saveUserReminders(userId: number, reminders: ReminderItem[]): void {
  if (!userId || userId <= 0) return;
  setStoredItem(getRemindersKey(userId), reminders);
}

export function removeRemindersForDocument(userId: number, documentTitle: string): void {
  const normalized = documentTitle.trim().toLowerCase();
  if (!userId || userId <= 0 || !normalized) return;
  const current = getUserReminders(userId);
  const next = current.filter(
    (item) => (item.sourceDocument || '').trim().toLowerCase() !== normalized
  );
  if (next.length !== current.length) {
    saveUserReminders(userId, next);
  }
}

export function getReminderSettings(): ReminderSettings {
  return getStoredItem<ReminderSettings>(STORAGE_KEYS.REMINDER_SETTINGS, DEFAULT_REMINDER_SETTINGS);
}

export function saveReminderSettings(settings: ReminderSettings): void {
  setStoredItem(STORAGE_KEYS.REMINDER_SETTINGS, settings);
}

export function parseReminderDateTimeMs(raw: string): number | null {
  const nowDate = new Date();
  const formatYmd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tomorrowDate = new Date(nowDate);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);

  const normalizedRelative = raw
    .replace(/\bToday\b/gi, formatYmd(nowDate))
    .replace(/\bTomorrow\b/gi, formatYmd(tomorrowDate));

  const cleaned = normalizedRelative
    .replace(/(\d+)(st|nd|rd|th)\b/gi, '$1')
    .replace(/(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/g, '$1 $2')
    .replace(/•/g, ' ')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  // Support "YYYY-MM-DD HH:mm" or "2026-12-08 5:00 PM"
  const isoMatch = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?)?$/i);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    let hour = isoMatch[4] ? Number(isoMatch[4]) : 9;
    const min = isoMatch[5] ? Number(isoMatch[5]) : 0;
    const ampm = isoMatch[6]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    const d = new Date(year, month, day, hour, min, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }
  const dmyMatch = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?)?$/i);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    let hour = dmyMatch[4] ? Number(dmyMatch[4]) : 9;
    const min = dmyMatch[5] ? Number(dmyMatch[5]) : 0;
    const ampm = dmyMatch[6]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    const d = new Date(year, month, day, hour, min, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }
  const d = new Date(cleaned);
  if (!Number.isNaN(d.getTime()) && /\d{4}/.test(cleaned)) {
    return d.getTime();
  }
  return null;
}

export function buildScheduledTimeLabel(deadline: string, timingPreset = '1 day before (9:00 AM)'): string {
  const cleanedDeadline = deadline.trim();
  if (
    !cleanedDeadline ||
    /no deadline in file/i.test(cleanedDeadline) ||
    /refer notice/i.test(cleanedDeadline) ||
    /^upcoming$/i.test(cleanedDeadline)
  ) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    const y = tomorrow.getFullYear();
    const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const d = String(tomorrow.getDate()).padStart(2, '0');
    return `${y}-${m}-${d} • 09:00`;
  }

  const presetLow = timingPreset.toLowerCase();
  const parsedMs = parseReminderDateTimeMs(cleanedDeadline);
  if (parsedMs !== null) {
    const dt = new Date(parsedMs);
    const hasExplicitTime = /\b\d{1,2}:\d{2}\b/.test(cleanedDeadline);
    const isExactCustom = presetLow.includes('custom') || presetLow.includes('exact');

    if (!isExactCustom) {
      if (presetLow.includes('7 days before')) {
        dt.setDate(dt.getDate() - 7);
        if (!hasExplicitTime) dt.setHours(9, 0, 0, 0);
      } else if (presetLow.includes('3 days before')) {
        dt.setDate(dt.getDate() - 3);
        if (!hasExplicitTime) dt.setHours(9, 0, 0, 0);
      } else if (presetLow.includes('1 day before')) {
        dt.setDate(dt.getDate() - 1);
        if (!hasExplicitTime) dt.setHours(9, 0, 0, 0);
      } else if (presetLow.includes('2 hours before')) {
        dt.setHours(dt.getHours() - 2);
      } else if (presetLow.includes('1 hour before')) {
        dt.setHours(dt.getHours() - 1);
      } else if ((presetLow.includes('due day') || presetLow.includes('day of')) && !hasExplicitTime) {
        dt.setHours(8, 30, 0, 0);
      }
    }

    // If relative offset fell into the past while the deadline itself is in the future, keep the future deadline
    const nowMs = Date.now();
    const chosen = dt.getTime() <= nowMs && parsedMs > nowMs ? new Date(parsedMs) : dt;

    const y = chosen.getFullYear();
    const m = String(chosen.getMonth() + 1).padStart(2, '0');
    const d = String(chosen.getDate()).padStart(2, '0');
    const hh = String(chosen.getHours()).padStart(2, '0');
    const mm = String(chosen.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d} • ${hh}:${mm}`;
  }

  if (presetLow.includes('custom') || presetLow.includes('exact')) {
    return cleanedDeadline || 'Scheduled';
  }

  const datePart = cleanedDeadline.includes('•') ? cleanedDeadline.split('•')[0].trim() : cleanedDeadline;
  const baseDate = datePart || 'Upcoming';
  if (presetLow.includes('evening')) {
    return `${baseDate} • 6:00 PM`;
  }
  if (presetLow.includes('morning') || presetLow.includes('due day') || presetLow.includes('day of')) {
    return `${baseDate} • 8:30 AM`;
  }
  return `${baseDate} • 9:00 AM`;
}

const FIRED_REMINDERS_KEY = 'notice2action_fired_reminders_v1';

function playReminderBeep(): void {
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
    // Ignore audio block
  }
}

export function checkAndFireDueWebReminders(
  userId: number,
  onFired?: (item: ReminderItem) => void
): void {
  if (!userId || userId <= 0) return;
  const settings = getReminderSettings();
  if (!settings.notificationsEnabled) return;

  const reminders = getUserReminders(userId);
  if (reminders.length === 0) return;

  const firedMap = getStoredItem<Record<string, number>>(FIRED_REMINDERS_KEY, {});
  const now = Date.now();
  let updatedFired = false;

  reminders.forEach((item) => {
    if (!item.initialEnabled || item.status !== 'active' || item.isPast) return;
    const targetMs =
      parseReminderDateTimeMs(item.scheduledTime) ?? parseReminderDateTimeMs(item.deadline);
    if (targetMs === null) return;

    const firedKey = `${item.id}::${item.scheduledTime}`;
    const alreadyFiredAt = firedMap[firedKey];
    // Fire if scheduled time is within the last 12 hours and hasn't fired for this schedule yet
    if (targetMs <= now && now - targetMs <= 12 * 60 * 60 * 1000 && !alreadyFiredAt) {
      firedMap[firedKey] = now;
      updatedFired = true;

      if (settings.soundEnabled) {
        playReminderBeep();
      }
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(`Reminder: ${item.title}`, {
          body: `${item.scheduledTime} • ${item.sourceDocument}`,
        });
      }
      onFired?.(item);
    }
  });

  if (updatedFired) {
    setStoredItem(FIRED_REMINDERS_KEY, firedMap);
  }
}

export function isTaskReminderActive(userId: number, taskTitle: string): boolean {
  const reminders = getUserReminders(userId);
  return reminders.some(
    (item) =>
      item.title.toLowerCase() === taskTitle.trim().toLowerCase() &&
      item.initialEnabled &&
      item.status === 'active'
  );
}

export function upsertTaskReminder(
  userId: number,
  params: {
    taskId: string;
    title: string;
    deadline: string;
    sourceDocument: string;
    timingPreset?: string;
    enabled?: boolean;
  }
): { reminder: ReminderItem; reminders: ReminderItem[] } {
  unmarkReminderDeleted(userId, {
    taskId: params.taskId,
    title: params.title,
    sourceDocument: params.sourceDocument,
  });
  const current = getUserReminders(userId);
  const preset = params.timingPreset || getReminderSettings().defaultTimingPreset;
  const enabled = params.enabled ?? true;
  const normalizedTitle = params.title.trim().toLowerCase();
  const normalizedSource = (params.sourceDocument || 'Notice Document').trim().toLowerCase();
  const idx = current.findIndex(
    (item) =>
      item.taskId === params.taskId ||
      (item.title.toLowerCase() === normalizedTitle &&
        (item.sourceDocument || 'Notice Document').trim().toLowerCase() === normalizedSource)
  );

  if (idx !== -1) {
    const updatedItem: ReminderItem = {
      ...current[idx],
      title: params.title,
      deadline: params.deadline,
      scheduledTime: buildScheduledTimeLabel(params.deadline, preset),
      sourceDocument: params.sourceDocument || current[idx].sourceDocument,
      timingPreset: preset,
      initialEnabled: enabled,
      status: enabled ? 'active' : 'cancelled',
    };
    const next = [...current];
    next[idx] = updatedItem;
    saveUserReminders(userId, next);
    return { reminder: updatedItem, reminders: next };
  }

  const created: ReminderItem = {
    id: crypto.randomUUID(),
    taskId: params.taskId,
    userId: String(userId),
    title: params.title,
    scheduledTime: buildScheduledTimeLabel(params.deadline, preset),
    deadline: params.deadline,
    initialEnabled: enabled,
    status: enabled ? 'active' : 'cancelled',
    isPast: false,
    sourceDocument: params.sourceDocument || 'Notice Document',
    timingPreset: preset,
  };
  const next = [created, ...current];
  saveUserReminders(userId, next);
  return { reminder: created, reminders: next };
}

export function toggleReminderForTask(
  userId: number,
  params: {
    taskId: string;
    title: string;
    deadline: string;
    sourceDocument: string;
  }
): { active: boolean; reminders: ReminderItem[] } {
  const activeNow = isTaskReminderActive(userId, params.title);
  const { reminders } = upsertTaskReminder(userId, {
    ...params,
    enabled: !activeNow,
  });
  return { active: !activeNow, reminders };
}

export function ensureDocumentReminder(
  userId: number,
  params: {
    documentTitle: string;
    primaryDeadline?: string;
    firstAction?: { id: string; title: string; dateTime?: string };
  }
): ReminderItem[] {
  const cleanTitle = params.documentTitle.trim();
  if (!userId || userId <= 0 || !cleanTitle) return getUserReminders(userId);

  const existing = getUserReminders(userId);
  const alreadyHasDocReminder = existing.some(
    (item) => (item.sourceDocument || '').trim().toLowerCase() === cleanTitle.toLowerCase()
  );
  if (alreadyHasDocReminder) return existing;

  const deadline =
    params.firstAction?.dateTime?.trim() ||
    params.primaryDeadline?.trim() ||
    'No deadline in file';
  const hasRealDeadline = deadline !== 'No deadline in file';
  const res = upsertTaskReminder(userId, {
    taskId: params.firstAction?.id || `doc_rem_${crypto.randomUUID()}`,
    title: params.firstAction?.title?.trim() || `Review ${cleanTitle}`,
    deadline,
    sourceDocument: cleanTitle,
    timingPreset: hasRealDeadline ? getReminderSettings().defaultTimingPreset : 'Follow-up alert',
    enabled: true,
  });
  return res.reminders;
}

export async function syncRemindersBestEffort(userId: number, reminders: ReminderItem[]): Promise<void> {
  if (!userId || userId <= 0 || reminders.length === 0) return;
  try {
    await reminderService.syncReminders(userId, reminders);
  } catch {
    // Backend reminder sync is best-effort alongside local schedule state
  }
}
