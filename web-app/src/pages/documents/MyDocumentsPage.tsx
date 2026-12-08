import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SkeletonCard,
} from '@/components/ui';
import { useAuth, useDebouncedValue, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService, taskService } from '@/services';
import type { ActionTask, NoticeDocument } from '@/types';
import { openGoogleCalendarEvent, removeRemindersForDocument } from '@/utils';

const PRESET_FILTERS = ['All', 'Academic', 'Financial', 'Exam', 'Holiday', 'General'] as const;

function matchesCategoryFilter(docCategory: string, filter: string): boolean {
  if (filter === 'All') return true;
  const catLower = docCategory.toLowerCase();
  const filterLower = filter.toLowerCase();
  if (filterLower === 'financial') {
    return /fee|bill|invoice|dues|payment|finance/.test(catLower);
  }
  if (filterLower === 'exam') {
    return /exam|schedule|test|semester/.test(catLower);
  }
  if (filterLower === 'academic') {
    return /academic|project|event|admission|exam/.test(catLower);
  }
  if (filterLower === 'holiday') {
    return /holiday|circular|closure/.test(catLower);
  }
  return catLower.includes(filterLower);
}

export function MyDocumentsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [documents, setDocuments] = useState<NoticeDocument[]>([]);
  const [tasks, setTasks] = useState<ActionTask[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebouncedValue(searchQuery, 180);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [lockFilter, setLockFilter] = useState<'all' | 'locked' | 'unlocked'>('all');

  const [docToDelete, setDocToDelete] = useState<NoticeDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchVaultData = useCallback(
    async (forceRefresh = false) => {
      if (!userId) return null;
      const [docsRes, tasksRes] = await Promise.all([
        documentService.fetchDocuments(userId, forceRefresh),
        taskService.fetchTasks(userId, forceRefresh),
      ]);
      return { docsRes, tasksRes };
    },
    [userId]
  );

  const loadVault = useCallback(
    async (silent = false) => {
      if (!userId) return;
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const res = await fetchVaultData(silent);
        if (res) {
          setDocuments(res.docsRes);
          setTasks(res.tasksRes);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to fetch uploaded documents.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchVaultData, userId]
  );

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchVaultData()
      .then((res) => {
        if (!active || !res) return;
        setDocuments(res.docsRes);
        setTasks(res.tasksRes);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch uploaded documents.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchVaultData, userId]);

  const completedTaskIds = useMemo(() => {
    return new Set(
      tasks
        .filter((t) => String(t.status).toLowerCase() === 'completed')
        .map((t) => t.id)
    );
  }, [tasks]);

  const filteredDocuments = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (!matchesCategoryFilter(doc.category || '', selectedCategory)) return false;
      if (lockFilter === 'locked' && !doc.is_locked) return false;
      if (lockFilter === 'unlocked' && doc.is_locked) return false;
      if (!q) return true;

      return (
        doc.document_title.toLowerCase().includes(q) ||
        (doc.issuing_authority || '').toLowerCase().includes(q) ||
        (doc.simple_explanation || '').toLowerCase().includes(q) ||
        (doc.category || '').toLowerCase().includes(q)
      );
    });
  }, [debouncedQuery, documents, lockFilter, selectedCategory]);

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    setIsDeleting(true);
    try {
      await documentService.deleteDocument({
        document_id: docToDelete.id && docToDelete.id > 0 ? docToDelete.id : undefined,
        user_id: userId,
        document_title: docToDelete.document_title,
      });
      removeRemindersForDocument(userId, docToDelete.document_title);
      setDocuments((prev) =>
        prev.filter((d) =>
          docToDelete.id ? d.id !== docToDelete.id : d.document_title !== docToDelete.document_title
        )
      );
      toast.success(`Removed "${docToDelete.document_title}" from vault`);
      setDocToDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete document');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Documents Vault"
        title="My Documents"
        description="Search, inspect, lock-unlock, calendar-sync, share, or remove your analyzed notices."
        backTo={ROUTES.DASHBOARD}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              isLoading={isRefreshing}
              onClick={() => void loadVault(true)}
            >
              Sync
            </Button>
            <Button
              size="sm"
              leftIcon={<Plus size={15} />}
              onClick={() => navigate(ROUTES.UPLOAD)}
            >
              Upload Notice
            </Button>
          </div>
        }
      />

      {/* Search & Filter Toolbar */}
      <Card>
        <CardContent className="mt-0 space-y-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                aria-label="Search uploaded documents"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by notice title, department, or keyword..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              {(['all', 'locked', 'unlocked'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLockFilter(mode)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    lockFilter === mode
                      ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  {mode === 'locked' ? 'Locked' : mode === 'unlocked' ? 'Unlocked' : 'All'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_FILTERS.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Content Area */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardContent className="mt-0 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-red-700 dark:text-red-400">
                Could not load your documents
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">{error}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadVault(false)}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredDocuments.length === 0 ? (
        <EmptyState
          icon={<FileText size={28} />}
          title={
            documents.length === 0 ? 'No Documents Uploaded Yet' : 'No Matching Documents Found'
          }
          description={
            documents.length === 0
              ? 'Upload or scan a notice circular to extract actions and populate your vault.'
              : 'Try adjusting your search query, category filter, or lock filter.'
          }
          action={
            documents.length === 0 ? (
              <Button leftIcon={<Upload size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
                Upload or Scan Notice
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setLockFilter('all');
                }}
              >
                Clear Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredDocuments.map((doc, idx) => {
            const docActions = doc.actions || [];
            const totalCount = docActions.length;
            const completedCount = docActions.filter((a) => completedTaskIds.has(a.id)).length;
            const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
            const detailId = doc.id || idx + 1;

            return (
              <Card
                key={`${doc.id ?? doc.document_title}-${idx}`}
                variant="interactive"
                onClick={() => navigate(`/documents/${detailId}`)}
                className="flex flex-col justify-between"
              >
                <CardContent className="mt-0 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="primary">{doc.category || 'Official Notice'}</Badge>
                      {doc.is_locked && (
                        <Badge variant="warning">
                          <Lock size={11} className="mr-1" />
                          PIN Locked
                        </Badge>
                      )}
                    </div>
                    {doc.days_remaining && (
                      <Badge variant="danger">{doc.days_remaining}</Badge>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                      {doc.document_title}
                    </h3>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Building2 size={12} />
                      {doc.issuing_authority || 'Administrative Office'}
                    </p>
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {doc.is_locked
                      ? 'Document summary is PIN-protected. Open record and verify PIN to view details.'
                      : doc.simple_explanation || doc.key_summary || 'Click to view notice details.'}
                  </p>

                  {/* Action Progress Bar */}
                  <div className="space-y-1 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-slate-600 dark:text-slate-300">
                        {doc.primary_deadline ? `Deadline: ${doc.primary_deadline}` : 'No deadline in file'}
                      </span>
                      <span className="text-blue-600 dark:text-blue-400">
                        {completedCount}/{totalCount} actions
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </CardContent>

                <div
                  className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Calendar size={14} />}
                      onClick={() =>
                        openGoogleCalendarEvent({
                          title: doc.document_title,
                          description: doc.simple_explanation || doc.key_summary,
                          deadlineText: doc.primary_deadline,
                          location: doc.issuing_authority,
                        })
                      }
                      title="Add to Google Calendar"
                    >
                      Calendar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Share2 size={14} />}
                      onClick={() => navigate(`/documents/${detailId}/share`)}
                      title="Share Notice"
                    >
                      Share
                    </Button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDocToDelete(doc)}
                    aria-label={`Delete ${doc.document_title}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(docToDelete)}
        onClose={() => setDocToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={isDeleting}
        title="Delete Notice Document?"
        description={`Are you sure you want to permanently remove "${docToDelete?.document_title}" from your MySQL document vault?`}
        confirmLabel="Delete Notice"
        variant="danger"
      />
    </div>
  );
}
