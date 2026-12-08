import { ROUTES } from '@/routes/routeConfig';
import { aiService, taskService } from '@/services';
import type { ActionTask, NoticeDocument } from '@/types';
import { getUserReminders, syncRemindersBestEffort, upsertTaskReminder } from './reminderStorage';

export interface VoiceCommandOutcome {
  kind: 'navigate' | 'action' | 'answer' | 'error';
  responseText: string;
  navigateTo?: string;
  source?: string;
}

const NAV_INTENTS: Array<{ triggers: string[]; route: string; label: string }> = [
  {
    triggers: ['scan document', 'scan notice', 'take photo', 'open camera', 'scan'],
    route: ROUTES.SCAN,
    label: 'Document Scanner',
  },
  {
    triggers: ['upload document', 'upload notice', 'import pdf', 'upload'],
    route: ROUTES.UPLOAD,
    label: 'Document Upload',
  },
  {
    triggers: ['my documents', 'show documents', 'view notices', 'all notices', 'documents'],
    route: ROUTES.DOCUMENTS,
    label: 'My Documents',
  },
  {
    triggers: ['my tasks', 'show tasks', 'view tasks', 'to do list', 'tasks'],
    route: ROUTES.TASKS,
    label: 'My Tasks',
  },
  {
    triggers: ['reminders', 'show reminders', 'open reminders', 'reminder'],
    route: ROUTES.REMINDERS,
    label: 'Reminders',
  },
  {
    triggers: ['calendar', 'show calendar', 'view schedule'],
    route: ROUTES.CALENDAR,
    label: 'Schedule Calendar',
  },
  {
    triggers: ['profile', 'my account', 'user profile'],
    route: ROUTES.PROFILE,
    label: 'My Profile',
  },
  {
    triggers: ['settings', 'privacy', 'open settings'],
    route: ROUTES.SETTINGS,
    label: 'Settings & Privacy',
  },
  {
    triggers: ['help', 'support', 'help desk'],
    route: ROUTES.HELP,
    label: 'Help & Support',
  },
  {
    triggers: ['ai assistant', 'open assistant', 'notice ai'],
    route: ROUTES.AI_ASSISTANT,
    label: 'AI Notice Assistant',
  },
  {
    triggers: ['home', 'dashboard', 'go home', 'main screen'],
    route: ROUTES.DASHBOARD,
    label: 'Dashboard Home',
  },
];

function extractSubject(clean: string, prefixes: string[]): string {
  for (const prefix of prefixes) {
    if (clean.startsWith(prefix)) {
      return clean
        .slice(prefix.length)
        .trim()
        .replace(/^(to|for)\s+/i, '');
    }
  }
  return '';
}

/**
 * TypeScript port of Android `VoiceCommandHandler.kt` & `NoticeApi.kt`,
 * wired directly to live MySQL documents/tasks and backend `/ai/ask_notice.php`.
 */
export async function executeAssistantCommand(params: {
  input: string;
  userId: number;
  documents: NoticeDocument[];
  tasks: ActionTask[];
  activeDocument?: NoticeDocument | null;
}): Promise<VoiceCommandOutcome> {
  const raw = params.input.trim();
  const clean = raw.toLowerCase();

  if (!clean) {
    return {
      kind: 'error',
      responseText: 'Please enter a command or question to submit.',
    };
  }

  // 1. Navigation commands (exact match or clear navigation phrase)
  for (const intent of NAV_INTENTS) {
    if (
      intent.triggers.some(
        (t) => clean === t || (t.includes(' ') && clean.includes(t))
      )
    ) {
      return {
        kind: 'navigate',
        navigateTo: intent.route,
        responseText: `Opening ${intent.label}...`,
        source: 'voice_command_handler',
      };
    }
  }

  // 2. Dynamic Task creation persisted to MySQL (`tasks/save_task.php`)
  if (clean.startsWith('add task') || clean.startsWith('create task') || clean.startsWith('new task')) {
    const subject = extractSubject(clean, ['add task', 'create task', 'new task']);
    if (subject) {
      const formattedTitle = subject.charAt(0).toUpperCase() + subject.slice(1);
      const taskId = crypto.randomUUID();
      if (params.userId > 0) {
        await taskService.saveTask({
          id: taskId,
          user_id: params.userId,
          title: formattedTitle,
          description: 'Created via Notice2Action Assistant',
          dateTime: 'Tomorrow • 5:00 PM',
          priority: 'High',
          status: 'pending',
          category: 'Assistant Action',
          checklist: ['Review instructions', 'Complete before deadline'],
        });
      }
      return {
        kind: 'action',
        navigateTo: ROUTES.TASKS,
        responseText: `Added task "${formattedTitle}" to your MySQL task schedule.`,
        source: 'voice_command_handler',
      };
    }
  }

  // 3. Dynamic Reminder creation synced via `reminders/sync_reminders.php`
  if (
    clean.startsWith('add reminder') ||
    clean.startsWith('remind me') ||
    clean.startsWith('create reminder')
  ) {
    const subject = extractSubject(clean, ['add reminder', 'remind me', 'create reminder']);
    if (subject) {
      const formattedTitle = subject.charAt(0).toUpperCase() + subject.slice(1);
      if (params.userId > 0) {
        const { reminders } = upsertTaskReminder(params.userId, {
          taskId: crypto.randomUUID(),
          title: formattedTitle,
          deadline: 'Tomorrow • 5:00 PM',
          sourceDocument: 'AI Assistant',
          timingPreset: '1 day before (9:00 AM)',
          enabled: true,
        });
        await syncRemindersBestEffort(params.userId, reminders);
      }
      return {
        kind: 'action',
        navigateTo: ROUTES.REMINDERS,
        responseText: `Created smart reminder for "${formattedTitle}".`,
        source: 'voice_command_handler',
      };
    }
  }

  // 4. Live workspace status & counts from MySQL records
  if (
    clean.includes('how many tasks') ||
    clean.includes('count tasks') ||
    clean === 'summary' ||
    clean.includes('workspace summary') ||
    clean.includes('overview')
  ) {
    const pendingTasks = params.tasks.filter(
      (t) => String(t.status).toLowerCase() !== 'completed'
    );
    const completedTasks = params.tasks.length - pendingTasks.length;
    const activeReminders = getUserReminders(params.userId).filter(
      (r) => r.initialEnabled && r.status === 'active'
    ).length;

    const nearest = pendingTasks[0]
      ? ` Next task: "${pendingTasks[0].title}" (${pendingTasks[0].dateTime}).`
      : '';

    return {
      kind: 'answer',
      responseText: `Workspace summary: ${params.documents.length} uploaded notice${
        params.documents.length === 1 ? '' : 's'
      }, ${pendingTasks.length} pending task${pendingTasks.length === 1 ? '' : 's'} (${completedTasks} completed), and ${activeReminders} active reminder${activeReminders === 1 ? '' : 's'}.${nearest}`,
      source: 'workspace_records',
    };
  }

  if (clean.includes('how many reminders') || clean.includes('count reminders')) {
    const activeReminders = getUserReminders(params.userId).filter(
      (r) => r.initialEnabled && r.status === 'active'
    ).length;
    return {
      kind: 'answer',
      responseText: `You have ${activeReminders} active reminder${
        activeReminders === 1 ? '' : 's'
      } scheduled.`,
      source: 'workspace_records',
    };
  }

  // 5. Real search across uploaded MySQL documents & tasks (`NoticeApi.queryNoticeDatabase` upgrade)
  if (clean.startsWith('find ') || clean.startsWith('search ')) {
    const keyword = extractSubject(clean, ['find', 'search', 'search for', 'look for']);
    if (keyword) {
      const matchedDocs = params.documents.filter(
        (d) =>
          d.document_title.toLowerCase().includes(keyword) ||
          (d.issuing_authority || '').toLowerCase().includes(keyword) ||
          (d.simple_explanation || '').toLowerCase().includes(keyword)
      );
      const matchedTasks = params.tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(keyword) ||
          (t.description || '').toLowerCase().includes(keyword) ||
          (t.category || '').toLowerCase().includes(keyword)
      );

      if (matchedDocs.length === 0 && matchedTasks.length === 0) {
        return {
          kind: 'answer',
          responseText: `I couldn't find any uploaded notices or tasks matching "${keyword}".`,
          source: 'workspace_records',
        };
      }

      const lines: string[] = [];
      matchedDocs.slice(0, 3).forEach((d) => {
        lines.push(`• Notice: ${d.document_title} (Deadline: ${d.primary_deadline || 'N/A'})`);
      });
      matchedTasks.slice(0, 3).forEach((t) => {
        lines.push(`• Task: ${t.title} (${t.priority} • ${t.dateTime || 'No date'})`);
      });

      return {
        kind: 'answer',
        responseText: `Matching records for "${keyword}":\n${lines.join('\n')}`,
        source: 'workspace_records',
      };
    }
  }

  // 6. Document Q&A routed directly to existing backend endpoint `POST /ai/ask_notice.php`
  const targetDoc = params.activeDocument || params.documents[0] || null;
  const docText = targetDoc
    ? targetDoc.raw_ocr_text || targetDoc.simple_explanation || targetDoc.key_summary || ''
    : '';
  const docTitle = targetDoc?.document_title || 'Notice';

  const res = await aiService.askNotice({
    question: raw,
    document_text: docText,
    document_title: docTitle,
    user_id: params.userId,
  });

  return {
    kind: 'answer',
    responseText: res.answer,
    source: res.source || 'notice_intelligence_engine',
  };
}
