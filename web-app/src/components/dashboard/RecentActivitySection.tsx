import { CheckCircle2, Clock, FileText } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/ui';
import type { ActionTask, NoticeDocument } from '@/types';

interface RecentActivitySectionProps {
  documents: NoticeDocument[];
  tasks: ActionTask[];
}

interface ActivityEntry {
  id: string;
  kind: 'document' | 'task_done' | 'task_open';
  title: string;
  detail: string;
  timestamp: string;
}

export function RecentActivitySection({ documents, tasks }: RecentActivitySectionProps) {
  const entries: ActivityEntry[] = [];

  for (const doc of documents) {
    entries.push({
      id: `doc_${doc.id ?? doc.document_title}`,
      kind: 'document',
      title: `Indexed "${doc.document_title}"`,
      detail: `${doc.category || 'General'} • ${doc.issuing_authority || 'Notice'}`,
      timestamp: doc.created_at || '',
    });
  }

  for (const task of tasks) {
    const done = task.status.toLowerCase() === 'completed';
    entries.push({
      id: `task_${task.id}`,
      kind: done ? 'task_done' : 'task_open',
      title: done ? `Completed "${task.title}"` : `Added task "${task.title}"`,
      detail: `${task.priority} priority • ${task.dateTime || 'Refer notice'}`,
      timestamp: task.created_at || '',
    });
  }

  const sortedEntries = entries
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, 6);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Chronological record of uploaded notices and task updates</CardDescription>
        </div>
        <Clock size={18} className="text-slate-400" />
      </CardHeader>

      <CardContent>
        {sortedEntries.length === 0 ? (
          <EmptyState
            icon={<Clock size={22} />}
            title="No Workspace Activity"
            description="Activity logs appear automatically as you scan notices and complete tasks."
            className="py-8"
          />
        ) : (
          <ul className="space-y-3">
            {sortedEntries.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    item.kind === 'document'
                      ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                      : item.kind === 'task_done'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
                  }`}
                >
                  {item.kind === 'document' ? (
                    <FileText size={14} />
                  ) : item.kind === 'task_done' ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <Clock size={14} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {item.detail}
                  </p>
                </div>
                {item.timestamp && (
                  <span className="shrink-0 text-[10px] font-mono text-slate-400">
                    {item.timestamp.slice(0, 10)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
