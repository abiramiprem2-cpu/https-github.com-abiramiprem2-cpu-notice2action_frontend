import type { ActionTask, BadgeItem, NoticeDocument } from '@/types';

/**
 * Computes real streak days and achievement badges from persisted user records
 * (ported from Android's StreakAndAchievementManager.kt without hardcoded fake metrics).
 */
export function computeAchievementsAndStreak(params: {
  documents: NoticeDocument[];
  tasks: ActionTask[];
  isDocLocked: boolean;
}): {
  streakDays: number;
  badges: BadgeItem[];
  unlockedCount: number;
} {
  const { documents, tasks, isDocLocked } = params;
  const completedCount = tasks.filter((t) => t.status.toLowerCase() === 'completed').length;
  const scannedCount = documents.length;
  const hasLockedDoc = isDocLocked || documents.some((d) => d.is_locked);

  // Derive active days from real created_at timestamps on documents and tasks
  const activeDates = new Set<string>();
  for (const doc of documents) {
    if (doc.created_at) activeDates.add(doc.created_at.slice(0, 10));
  }
  for (const task of tasks) {
    if (task.created_at) activeDates.add(task.created_at.slice(0, 10));
  }

  const streakDays = activeDates.size > 0 ? activeDates.size : 0;

  const badges: BadgeItem[] = [
    {
      id: 'first_step',
      title: 'First Step',
      description: 'Completed your first action from an official notice.',
      unlocked: completedCount >= 1,
    },
    {
      id: 'streak_warrior',
      title: 'Streak Champion',
      description: 'Active across 2 or more distinct workspace days.',
      unlocked: streakDays >= 2,
    },
    {
      id: 'productivity_pro',
      title: 'Action Master',
      description: 'Successfully resolved 5 or more notice checklist tasks.',
      unlocked: completedCount >= 5,
    },
    {
      id: 'document_vault',
      title: 'Document Guardian',
      description: 'Protected sensitive notice records with document security.',
      unlocked: hasLockedDoc,
    },
    {
      id: 'notice_prodigy',
      title: 'Notice Archivist',
      description: 'Scanned and indexed 3 or more official notices & circulars.',
      unlocked: scannedCount >= 3 || completedCount >= 3,
    },
    {
      id: 'zero_overdue',
      title: 'All Caught Up',
      description: 'Resolved every pending task across your uploaded notices.',
      unlocked: tasks.length > 0 && completedCount === tasks.length,
    },
  ];

  return {
    streakDays,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
  };
}

/**
 * Generates contextual Daily AI Briefing text strictly from real fetched records.
 */
export function buildDailyBriefingMessage(
  documents: NoticeDocument[],
  tasks: ActionTask[]
): string {
  const pendingTasks = tasks.filter((t) => t.status.toLowerCase() !== 'completed');
  const highPriorityTask =
    pendingTasks.find((t) => {
      const p = t.priority.toLowerCase();
      return p === 'high' || p === 'urgent';
    }) || pendingTasks[0];

  if (pendingTasks.length === 0 && documents.length > 0) {
    return `All tasks are up to date! You have resolved all items across your ${documents.length} active notice${documents.length > 1 ? 's' : ''}.`;
  }

  if (highPriorityTask) {
    return `You have ${pendingTasks.length} pending action${pendingTasks.length > 1 ? 's' : ''}. Priority focus: "${highPriorityTask.title}" (${highPriorityTask.dateTime || 'Refer notice'}).`;
  }

  if (documents.length > 0) {
    return `You have ${documents.length} indexed notice${documents.length > 1 ? 's' : ''} with ${pendingTasks.length} pending step${pendingTasks.length === 1 ? '' : 's'}.`;
  }

  return 'Welcome to Notice2Action! Scan or upload your first bill, official circular, or exam notice to extract deadlines and action items.';
}

/**
 * Resolves time-of-day greeting matching DashboardScreens.kt.
 */
export function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}
