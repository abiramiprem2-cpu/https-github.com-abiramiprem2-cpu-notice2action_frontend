import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckSquare,
  FileText,
  Loader2,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Dialog } from '@/components/ui';
import { useAuth, useDebouncedValue } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService, taskService } from '@/services';
import type { ActionTask, NoticeDocument } from '@/types';

interface SearchEntry {
  id: string;
  kind: 'notice' | 'task' | 'action';
  title: string;
  subtitle: string;
  badge?: string;
  route: string;
}

const QUICK_NAV_ACTIONS: SearchEntry[] = [
  {
    id: 'nav-upload',
    kind: 'action',
    title: 'Upload Notice Document',
    subtitle: 'PDF, image scan, DOCX, TXT, or paste text',
    route: ROUTES.UPLOAD,
  },
  {
    id: 'nav-scan',
    kind: 'action',
    title: 'Scan Document with Camera',
    subtitle: 'Live scanner viewfinder & alignment guides',
    route: ROUTES.SCAN,
  },
  {
    id: 'nav-ai',
    kind: 'action',
    title: 'Open AI Notice Assistant',
    subtitle: 'Ask questions about deadlines, fines, and enclosures',
    route: ROUTES.AI_ASSISTANT,
  },
  {
    id: 'nav-tasks',
    kind: 'action',
    title: 'Create New Task',
    subtitle: 'Add action item with due date and reminder',
    route: ROUTES.TASK_NEW,
  },
  {
    id: 'nav-calendar',
    kind: 'action',
    title: 'Open Schedule Calendar',
    subtitle: 'Monthly deadline and reminder overview',
    route: ROUTES.CALENDAR,
  },
];

export interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function CommandSearchModal({ open, onClose }: CommandSearchModalProps) {
  if (!open) return null;
  return <CommandSearchContent onClose={onClose} />;
}

function CommandSearchContent({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 150);
  const [documents, setDocuments] = useState<NoticeDocument[]>([]);
  const [tasks, setTasks] = useState<ActionTask[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    Promise.all([documentService.fetchDocuments(userId), taskService.fetchTasks(userId)])
      .then(([docsRes, tasksRes]) => {
        if (!active) return;
        setDocuments(docsRes);
        setTasks(tasksRes);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const entries = useMemo<SearchEntry[]>(() => {
    const q = debouncedQuery.trim().toLowerCase();

    const docEntries: SearchEntry[] = documents
      .filter(
        (d) =>
          !q ||
          d.document_title.toLowerCase().includes(q) ||
          (d.issuing_authority || '').toLowerCase().includes(q) ||
          (d.category || '').toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((d, idx) => ({
        id: `doc-${d.id ?? idx}`,
        kind: 'notice',
        title: d.document_title,
        subtitle: `${d.issuing_authority || 'Official Notice'} • ${d.primary_deadline || 'Notice'}`,
        badge: d.days_remaining || 'Notice',
        route: `/documents/${d.id ?? idx + 1}`,
      }));

    const taskEntries: SearchEntry[] = tasks
      .filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.category || '').toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((t) => ({
        id: `task-${t.id}`,
        kind: 'task',
        title: t.title,
        subtitle: `${t.dateTime || 'No deadline'} • ${t.status}`,
        badge: t.priority,
        route: `/tasks/${encodeURIComponent(t.id)}`,
      }));

    const actionEntries = QUICK_NAV_ACTIONS.filter(
      (a) => !q || a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)
    );

    return [...docEntries, ...taskEntries, ...actionEntries];
  }, [debouncedQuery, documents, tasks]);

  const safeIndex = Math.min(activeIndex, Math.max(0, entries.length - 1));

  const handleSelect = (entry: SearchEntry) => {
    onClose();
    navigate(entry.route);
  };

  return (
    <Dialog open onClose={onClose} title="Search Workspace" maxWidth="lg">
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search size={16} className="pointer-events-none absolute left-3.5 text-slate-400" />
          <input
            type="search"
            aria-label="Search notices, tasks, deadlines, or workspace actions"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && entries.length > 0) {
                e.preventDefault();
                setActiveIndex((prev) => (prev + 1) % entries.length);
              } else if (e.key === 'ArrowUp' && entries.length > 0) {
                e.preventDefault();
                setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
              } else if (e.key === 'Enter' && entries[safeIndex]) {
                e.preventDefault();
                handleSelect(entries[safeIndex]);
              }
            }}
            placeholder="Search notices, tasks, deadlines, or workspace actions..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-12 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          {isLoading ? (
            <Loader2 size={15} className="absolute right-3.5 animate-spin text-blue-600" />
          ) : (
            <kbd className="absolute right-3 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-700 dark:text-slate-300">
              ESC
            </kbd>
          )}
        </div>

        <div className="max-h-80 space-y-1 overflow-y-auto pr-0.5">
          {entries.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No notices, tasks, or commands matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            entries.map((item, idx) => {
              const isSelected = idx === safeIndex;
              const Icon =
                item.kind === 'notice'
                  ? FileText
                  : item.kind === 'task'
                    ? CheckSquare
                    : item.id === 'nav-scan'
                      ? Camera
                      : item.id === 'nav-ai'
                        ? Sparkles
                        : item.id === 'nav-calendar'
                          ? Calendar
                          : Upload;

              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-100'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        item.kind === 'notice'
                          ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/60 dark:text-blue-300'
                          : item.kind === 'task'
                            ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {item.badge && <Badge variant="neutral">{item.badge}</Badge>}
                    <ArrowRight size={13} className="text-slate-400" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-slate-800">
          <span>Use ↑↓ arrows and Enter to navigate</span>
          <span>Shortcut: / or Ctrl + K</span>
        </div>
      </div>
    </Dialog>
  );
}
