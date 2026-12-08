import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { NoticeAiQaPanel } from '@/components/ai';
import { DocumentSecurityOtpModal } from '@/components/auth';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  Input,
  PageHeader,
  SkeletonCard,
} from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService, taskService } from '@/services';
import type { ActionTask, NoticeDocument } from '@/types';
import {
  downloadIcsCalendarFile,
  openGoogleCalendarEvent,
  removeRemindersForDocument,
  synthesizeNoticeAnalysis,
} from '@/utils';

const UNLOCKED_SESSION_KEY = 'notice2action_unlocked_docs_session';

function readUnlockedSet(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(UNLOCKED_SESSION_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function markUnlockedInSession(docKey: string): void {
  const current = readUnlockedSet();
  current.add(docKey);
  try {
    window.sessionStorage.setItem(UNLOCKED_SESSION_KEY, JSON.stringify([...current]));
  } catch {
    // Ignore storage error
  }
}

export function DocumentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [documentRecord, setDocumentRecord] = useState<NoticeDocument | null>(null);
  const [tasks, setTasks] = useState<ActionTask[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  // Security PIN Gate State
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showOtpResetModal, setShowOtpResetModal] = useState(false);

  // Content Display State
  const [explanationLang, setExplanationLang] = useState<'en' | 'ta'>('en');
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    Promise.all([documentService.fetchDocuments(userId), taskService.fetchTasks(userId)])
      .then(([docsRes, tasksRes]) => {
        if (!active) return;
        const numericId = Number(id);
        const found =
          docsRes.find((d) => Number.isFinite(numericId) && d.id === numericId) ||
          docsRes[0] ||
          null;
        setDocumentRecord(found);
        setTasks(tasksRes);
        setError(null);
        if (found) {
          const docKey = String(found.id || found.document_title);
          setIsUnlocked(!found.is_locked || readUnlockedSet().has(docKey));
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch notice details.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, userId]);

  const taskStatusMap = useMemo(() => {
    const map = new Map<string, string>();
    tasks.forEach((t) => map.set(t.id, String(t.status)));
    return map;
  }, [tasks]);

  const synthesizedExtras = useMemo(() => {
    if (!documentRecord) return null;
    return synthesizeNoticeAnalysis(
      documentRecord.raw_ocr_text || documentRecord.simple_explanation || '',
      documentRecord.document_title
    );
  }, [documentRecord]);

  const handleUnlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!documentRecord) return;
    const expectedPin = (user?.doc_pin || '').trim() || '1234';
    if (pinInput.trim() === expectedPin) {
      const docKey = String(documentRecord.id || documentRecord.document_title);
      markUnlockedInSession(docKey);
      setIsUnlocked(true);
      setPinError('');
      setPinInput('');
      toast.success('Document unlocked for this session');
    } else {
      setPinError(
        user?.doc_pin
          ? 'Incorrect Document PIN. Check your custom PIN or reset it via OTP.'
          : 'Incorrect Document PIN. Default PIN is 1234 unless changed in Settings.'
      );
    }
  };

  const handleToggleActionStatus = async (actionId: string) => {
    const currentStatus = (taskStatusMap.get(actionId) || 'pending').toLowerCase();
    const nextStatus = currentStatus === 'completed' ? 'pending' : 'completed';

    setTasks((prev) =>
      prev.map((t) => (t.id === actionId ? { ...t, status: nextStatus } : t))
    );

    try {
      await taskService.updateTaskStatus(actionId, nextStatus);
      toast.success(
        nextStatus === 'completed' ? 'Action marked completed' : 'Action reopened'
      );
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => (t.id === actionId ? { ...t, status: currentStatus } : t))
      );
      toast.error(err instanceof Error ? err.message : 'Failed to update task status');
    }
  };

  const handleDeleteDocument = async () => {
    if (!documentRecord) return;
    setIsDeleting(true);
    try {
      await documentService.deleteDocument({
        document_id: documentRecord.id && documentRecord.id > 0 ? documentRecord.id : undefined,
        user_id: userId,
        document_title: documentRecord.document_title,
      });
      removeRemindersForDocument(userId, documentRecord.document_title);
      toast.success(`Deleted "${documentRecord.document_title}"`);
      navigate(ROUTES.DOCUMENTS, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete document');
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error || !documentRecord) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader
          eyebrow="Notice Record"
          title="Document Details"
          backTo={ROUTES.DOCUMENTS}
        />
        <EmptyState
          icon={<FileText size={26} />}
          title={error ? 'Unable to load notice' : 'Document Not Found'}
          description={error || 'This document may have been deleted or moved.'}
          action={
            <Button onClick={() => navigate(ROUTES.DOCUMENTS)}>Back to My Documents</Button>
          }
        />
      </div>
    );
  }

  const docActions = documentRecord.actions || [];
  const explanationText =
    explanationLang === 'ta' && synthesizedExtras?.tamilExplanation
      ? synthesizedExtras.tamilExplanation
      : documentRecord.simple_explanation || documentRecord.key_summary;

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Notice Record"
        title={documentRecord.document_title}
        description={`${documentRecord.issuing_authority || 'Administrative Office'} • ${documentRecord.category || 'Official Notice'}`}
        backTo={ROUTES.DOCUMENTS}
        actions={
          isUnlocked && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Share2 size={14} />}
                onClick={() => navigate(`/documents/${documentRecord.id || id}/share`)}
              >
                Share
              </Button>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 size={14} />}
                onClick={() => setDeleteDialogOpen(true)}
              >
                Delete
              </Button>
            </div>
          )
        }
      />

      {!isUnlocked ? (
        <Card className="mx-auto max-w-lg">
          <CardContent className="mt-0 space-y-4 py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <Lock size={26} />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Document Protection Lock
              </h2>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                This notice is marked as important/sensitive. Enter your Document Security PIN to unlock details (default PIN: 1234).
              </p>
            </div>

            <form onSubmit={handleUnlockSubmit} className="space-y-3 text-left">
              <Input
                type="password"
                label="Document Security PIN"
                placeholder="Enter PIN (4–8 digits)"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError('');
                }}
                error={pinError || undefined}
                autoFocus
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowOtpResetModal(true)}
                  className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  Forgot PIN? Reset via Phone OTP
                </button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(ROUTES.DOCUMENTS)}
                  >
                    Back
                  </Button>
                  <Button type="submit" size="sm" leftIcon={<ShieldCheck size={14} />}>
                    Unlock
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Main Left Column */}
          <div className="space-y-5 lg:col-span-7">
            {/* Primary Deadline Highlight (only shown when deadline exists in file) */}
            {documentRecord.primary_deadline && (
              <Card className="border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/25">
                <CardContent className="mt-0 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Calendar size={18} className="text-red-600 dark:text-red-400" />
                      <div>
                        <p className="text-[11px] font-bold tracking-wider text-red-700 uppercase dark:text-red-300">
                          Primary Deadline
                        </p>
                        <p className="text-sm font-extrabold text-red-950 dark:text-red-100">
                          {documentRecord.primary_deadline}
                        </p>
                      </div>
                    </div>
                    {documentRecord.days_remaining && (
                      <Badge variant="danger">{documentRecord.days_remaining}</Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="danger"
                      leftIcon={<Calendar size={14} />}
                      onClick={() =>
                        openGoogleCalendarEvent({
                          title: documentRecord.document_title,
                          description: documentRecord.simple_explanation || documentRecord.key_summary,
                          deadlineText: documentRecord.primary_deadline,
                          location: documentRecord.issuing_authority,
                        })
                      }
                    >
                      Add to Google Calendar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Download size={14} />}
                      onClick={() => {
                        downloadIcsCalendarFile({
                          title: documentRecord.document_title,
                          description: documentRecord.simple_explanation || documentRecord.key_summary,
                          deadlineText: documentRecord.primary_deadline,
                          location: documentRecord.issuing_authority,
                        });
                        toast.success('Calendar .ics file downloaded');
                      }}
                    >
                      Download .ics
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* AI Simple Explanation Card */}
            <Card>
              <CardContent className="mt-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles size={17} className="text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      AI Simple Explanation
                    </h3>
                  </div>

                  <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setExplanationLang('en')}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                        explanationLang === 'en'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setExplanationLang('ta')}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                        explanationLang === 'ta'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      தமிழ்
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {explanationText || 'No summary text saved for this notice.'}
                </p>

                <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 size={13} />
                    {documentRecord.issuing_authority || 'Administrative Office'}
                  </span>
                  {documentRecord.created_at && (
                    <span>Saved: {documentRecord.created_at.slice(0, 10)}</span>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Interactive Action Items Checklist */}
            <Card>
              <CardContent className="mt-0 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Action Items Checklist ({docActions.length})
                  </h3>
                  <Badge variant="primary">Synced with Tasks</Badge>
                </div>

                {docActions.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No action items attached to this notice.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {docActions.map((act) => {
                      const isDone =
                        (taskStatusMap.get(act.id) || 'pending').toLowerCase() === 'completed';

                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => void handleToggleActionStatus(act.id)}
                          className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition-colors hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                              isDone
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                            }`}
                          >
                            {isDone && <Check size={13} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-semibold ${
                                isDone
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {act.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Due: {act.dateTime} • {act.priorityText} priority
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Collapsible Raw OCR Text */}
            {documentRecord.raw_ocr_text && (
              <Card>
                <CardContent className="mt-0 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowRawOcr((prev) => !prev)}
                    className="flex w-full items-center justify-between text-left cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                      <FileText size={15} className="text-slate-500" />
                      Extracted OCR Text
                    </span>
                    {showRawOcr ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {showRawOcr && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                      <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300">
                        {documentRecord.raw_ocr_text}
                      </pre>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Copy size={13} />}
                          onClick={async () => {
                            await navigator.clipboard.writeText(documentRecord.raw_ocr_text);
                            toast.success('OCR text copied');
                          }}
                        >
                          Copy Text
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column: Live AI Q&A */}
          <div className="lg:col-span-5">
            <NoticeAiQaPanel
              documentTitle={documentRecord.document_title}
              documentText={
                documentRecord.raw_ocr_text ||
                documentRecord.simple_explanation ||
                documentRecord.key_summary ||
                ''
              }
              offlineDraft={synthesizedExtras}
              compact
            />
          </div>
        </div>
      )}

      <DocumentSecurityOtpModal
        open={showOtpResetModal}
        onClose={() => setShowOtpResetModal(false)}
        onSuccess={() => {
          const docKey = String(documentRecord.id || documentRecord.document_title);
          markUnlockedInSession(docKey);
          setIsUnlocked(true);
          setShowOtpResetModal(false);
        }}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={() => void handleDeleteDocument()}
        isLoading={isDeleting}
        title="Delete Document?"
        description={`Remove "${documentRecord.document_title}" permanently from My Documents?`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
