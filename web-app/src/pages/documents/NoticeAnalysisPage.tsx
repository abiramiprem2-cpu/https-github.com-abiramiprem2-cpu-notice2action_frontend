import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  HelpCircle,
  ListChecks,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { NoticeAiQaPanel } from '@/components/ai';
import { CapturePipelineStepper } from '@/components/documents/CapturePipelineStepper';
import { Badge, Button, Card, CardContent, EmptyState, Input, PageHeader } from '@/components/ui';
import { useAuth, useDocumentCapture, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import {
  ensureDocumentReminder,
  isTaskReminderActive,
  syncRemindersBestEffort,
  toggleReminderForTask,
} from '@/utils';

function priorityBadgeVariant(priority: string): 'danger' | 'warning' | 'success' {
  const low = priority.toLowerCase();
  if (low === 'high') return 'danger';
  if (low === 'medium') return 'warning';
  return 'success';
}

export function NoticeAnalysisPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const {
    hasSession,
    fileName,
    isAnalyzing,
    analysisProgress,
    analysisStatus,
    analysisDraft,
    runAnalysis,
    toggleActionConfirmed,
    updateDraftFields,
  } = useDocumentCapture();

  const [explanationLang, setExplanationLang] = useState<'en' | 'ta'>('en');
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');

  // Track which tasks have smart reminder enabled locally
  const [reminderMap, setReminderMap] = useState<Record<string, boolean>>({});
  const autoReminderCreatedRef = useRef<string | null>(null);
  const userId = user?.id ?? 0;

  useEffect(() => {
    if (!hasSession || analysisDraft || isAnalyzing) return;
    const timer = window.setTimeout(() => {
      void runAnalysis(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [hasSession, analysisDraft, isAnalyzing, runAnalysis]);

  // Automatically create a reminder as soon as a notice document is uploaded & analyzed
  useEffect(() => {
    if (!userId || !analysisDraft) return;
    const draftKey = `${userId}::${analysisDraft.documentTitle}`;
    if (autoReminderCreatedRef.current === draftKey) return;
    autoReminderCreatedRef.current = draftKey;
    const updated = ensureDocumentReminder(userId, {
      documentTitle: analysisDraft.documentTitle,
      primaryDeadline: analysisDraft.primaryDeadline,
      firstAction: analysisDraft.actions[0],
    });
    if (updated.length > 0) {
      void syncRemindersBestEffort(userId, updated);
    }
  }, [userId, analysisDraft]);

  if (!hasSession) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader
          eyebrow="AI Analysis"
          title="Notice Details & Q&A"
          description="Plain-language summary, extracted deadlines, and AI notice assistant."
          backTo={ROUTES.UPLOAD}
        />
        <EmptyState
          icon={<FileText size={26} />}
          title="No notice document to analyze"
          description="Upload a PDF/image or paste notice text first to generate insights and tasks."
          action={
            <Button leftIcon={<Upload size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
              Go to Upload Document
            </Button>
          }
        />
      </div>
    );
  }

  if (isAnalyzing || !analysisDraft) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader
          eyebrow="AI Analysis"
          title="Analyzing Notice Document"
          description={fileName || 'Extracting notice meaning and actions...'}
          backTo={ROUTES.PREVIEW}
        />
        <CapturePipelineStepper activeStep="analysis" />
        <Card>
          <CardContent className="mt-0 flex flex-col items-center justify-center space-y-4 py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
              <Sparkles size={30} className="animate-pulse" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Processing &ldquo;{fileName || 'Notice Document'}&rdquo;
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {analysisStatus}
              </p>
            </div>
            <div className="w-full max-w-md space-y-1.5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${Math.max(12, analysisProgress)}%` }}
                />
              </div>
              <p className="text-right text-[11px] font-bold text-blue-600 dark:text-blue-400">
                {analysisProgress}%
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isReminderOn = (actionTitle: string): boolean => {
    if (actionTitle in reminderMap) return reminderMap[actionTitle];
    return isTaskReminderActive(userId, actionTitle);
  };

  const handleToggleReminder = async (action: {
    id: string;
    title: string;
    dateTime: string;
  }) => {
    if (!userId) {
      toast.warning('Sign in required to save reminders.');
      return;
    }
    const result = toggleReminderForTask(userId, {
      taskId: action.id,
      title: action.title,
      deadline: action.dateTime,
      sourceDocument: analysisDraft.documentTitle,
    });
    setReminderMap((prev) => ({ ...prev, [action.title]: result.active }));
    await syncRemindersBestEffort(userId, result.reminders);

    if (result.active) {
      toast.success(`Smart reminder active for "${action.title}"`);
    } else {
      toast.info('Reminder paused for this task');
    }
  };

  const handleCopyOcr = async () => {
    try {
      await navigator.clipboard.writeText(analysisDraft.rawOcrText);
      toast.success('Extracted OCR text copied to clipboard');
    } catch {
      toast.error('Clipboard access unavailable');
    }
  };

  const selectedActionsCount = analysisDraft.actions.filter((a) => a.isConfirmed).length;

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="AI Notice Intelligence"
        title="Notice Analysis & Q&A"
        description="Plain-language explanation, extracted action items, timelines, and live document Q&A."
        backTo={ROUTES.PREVIEW}
        actions={
          <Button
            rightIcon={<ArrowRight size={15} />}
            onClick={() => navigate(ROUTES.REVIEW_ACTIONS)}
          >
            Review Actions ({selectedActionsCount})
          </Button>
        }
      />

      <CapturePipelineStepper activeStep="analysis" />

      {/* Title & Classification Header Card */}
      <Card>
        <CardContent className="mt-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary" dot>
              {analysisDraft.category}
            </Badge>
            <Badge variant="success">
              <CheckCircle2 size={12} className="mr-1" />
              OCR Verified
            </Badge>
          </div>

          {editingTitle ? (
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                containerClassName="flex-1 min-w-[220px]"
              />
              <Button
                size="sm"
                onClick={() => {
                  if (titleInput.trim()) {
                    updateDraftFields({ documentTitle: titleInput.trim() });
                  }
                  setEditingTitle(false);
                }}
              >
                Save Title
              </Button>
              <Button variant="outline" size="sm" onClick={() => setEditingTitle(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                {analysisDraft.documentTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setTitleInput(analysisDraft.documentTitle);
                  setEditingTitle(true);
                }}
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
              >
                Rename Notice
              </button>
            </div>
          )}

          <div className={`grid gap-3 border-t border-slate-100 pt-3 text-xs ${analysisDraft.primaryDeadline ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} dark:border-slate-800`}>
            <div>
              <p className="font-bold tracking-wider text-slate-400 uppercase">Issuing Authority</p>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                {analysisDraft.issuingAuthority}
              </p>
            </div>
            <div>
              <p className="font-bold tracking-wider text-slate-400 uppercase">Reference Code</p>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                {analysisDraft.referenceNumber}
              </p>
            </div>
            {analysisDraft.primaryDeadline && (
              <div>
                <p className="font-bold tracking-wider text-slate-400 uppercase">Primary Deadline</p>
                <p className="mt-0.5 font-semibold text-amber-700 dark:text-amber-400">
                  {analysisDraft.primaryDeadline}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Main Analysis Column */}
        <div className="space-y-5 lg:col-span-7">
          {/* Card 1: What is this document about? (Bilingual EN / Tamil) */}
          <Card>
            <CardContent className="mt-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                    <HelpCircle size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {explanationLang === 'ta'
                        ? 'இந்த ஆவணம் எதைப் பற்றியது?'
                        : 'What is this document about?'}
                    </h3>
                    <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      {explanationLang === 'ta'
                        ? `AI எளிய விளக்கம் • ${analysisDraft.aiEngine || 'On-Device AI'}`
                        : `AI Simple Explanation • ${analysisDraft.aiEngine || 'On-Device AI'}`}
                    </p>
                  </div>
                </div>

                <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setExplanationLang('en')}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      explanationLang === 'en'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setExplanationLang('ta')}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      explanationLang === 'ta'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    }`}
                  >
                    தமிழ்
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
                {explanationLang === 'ta'
                  ? analysisDraft.tamilExplanation
                  : analysisDraft.whatIsItAbout}
              </div>
            </CardContent>
          </Card>

          {/* Card 2: What do I need to do? (Action Checklist + Source Highlight + Smart Reminder) */}
          <Card>
            <CardContent className="mt-0 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                    <ListChecks size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {explanationLang === 'ta'
                        ? 'நான் என்ன செய்ய வேண்டும்?'
                        : 'What do I need to do?'}
                    </h3>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      Select actions to include &amp; set smart deadline reminders
                    </p>
                  </div>
                </div>
                <Badge variant="primary">{analysisDraft.actions.length} Identified</Badge>
              </div>

              {analysisDraft.requiredDocuments.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Required Documents in This Notice
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {analysisDraft.requiredDocuments.map((docName) => (
                      <Badge key={docName} variant="warning">
                        {docName}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {analysisDraft.actions.map((action, idx) => {
                  const displayTitle =
                    explanationLang === 'ta' && analysisDraft.tamilActions[idx]
                      ? analysisDraft.tamilActions[idx]
                      : action.title;
                  const activeReminder = isReminderOn(action.title);

                  return (
                    <div
                      key={action.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        action.isConfirmed
                          ? 'border-blue-200 bg-blue-50/30 dark:border-blue-900/60 dark:bg-blue-950/20'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={action.isConfirmed}
                          onChange={() => toggleActionConfirmed(action.id)}
                          aria-label={`Select action ${action.title}`}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p
                              className={`text-sm font-bold ${
                                action.isConfirmed
                                  ? 'text-slate-900 dark:text-slate-100'
                                  : 'text-slate-500 line-through dark:text-slate-400'
                              }`}
                            >
                              {displayTitle}
                            </p>
                            <Badge variant={priorityBadgeVariant(action.priorityText)}>
                              {action.priorityText}
                            </Badge>
                          </div>

                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {action.description}
                          </p>

                          {(action.dateTime || action.daysLeft) && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {action.dateTime && (
                                <span className="inline-flex items-center gap-1 font-medium">
                                  <Calendar size={12} />
                                  {action.dateTime}
                                </span>
                              )}
                              {action.dateTime && action.daysLeft && <span>•</span>}
                              {action.daysLeft && <span>{action.daysLeft}</span>}
                            </div>
                          )}

                          {action.quote && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                              Detected in Notice: {action.quote}
                            </div>
                          )}

                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => void handleToggleReminder(action)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                activeReminder
                                  ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {activeReminder ? <BellRing size={12} /> : <Bell size={12} />}
                              {activeReminder
                                ? 'Smart Reminder Active (1 day before)'
                                : 'Set Smart Reminder (1 day before)'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Card 5: Collapsible Extracted OCR Text */}
          <Card>
            <CardContent className="mt-0 space-y-3">
              <button
                type="button"
                onClick={() => setShowRawOcr((prev) => !prev)}
                className="flex w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                  <FileText size={16} className="text-slate-500" />
                  Extracted Raw OCR Text
                </span>
                {showRawOcr ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
              </button>

              {showRawOcr && (
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                  <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {analysisDraft.rawOcrText}
                  </pre>
                  <div className="flex justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Copy size={13} />}
                      onClick={() => void handleCopyOcr()}
                    >
                      Copy OCR Text
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Deadlines + Required Docs + Live AI Q&A */}
        <div className="space-y-5 lg:col-span-5">
          {/* Card 3: By When Should I Do It? (Only show deadline block when deadline exists in file) */}
          {(analysisDraft.primaryDeadline || analysisDraft.requiredDocuments.length > 0) && (
            <Card>
              <CardContent className="mt-0 space-y-3.5">
                {analysisDraft.primaryDeadline && (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                          <Clock size={18} />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            By when should I do it?
                          </h3>
                          <p className="text-xs text-amber-700 dark:text-amber-400">
                            Key deadlines &amp; submission checklist
                          </p>
                        </div>
                      </div>
                      {analysisDraft.daysRemaining && (
                        <Badge variant="danger">{analysisDraft.daysRemaining}</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/90 p-3 dark:border-amber-900/60 dark:bg-amber-950/40">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                        <Calendar size={18} />
                      </span>
                      <div>
                        <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          Primary Cut-off Deadline
                        </p>
                        <p className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                          {analysisDraft.primaryDeadline}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {analysisDraft.requiredDocuments.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Suggested Supporting Documents
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysisDraft.requiredDocuments.map((doc) => (
                        <Badge key={doc} variant="neutral">
                          {doc}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Card 4: Ask About This Document (Live AI Q&A Endpoint) */}
          <NoticeAiQaPanel
            documentTitle={analysisDraft.documentTitle}
            documentText={analysisDraft.rawOcrText}
            offlineDraft={analysisDraft}
            compact
          />
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          <span className="font-bold text-slate-900 dark:text-slate-100">
            {selectedActionsCount}
          </span>{' '}
          of {analysisDraft.actions.length} extracted actions selected to review and save.
        </p>
        <Button
          size="lg"
          rightIcon={<ArrowRight size={16} />}
          onClick={() => navigate(ROUTES.REVIEW_ACTIONS)}
        >
          Review Suggested Actions ({selectedActionsCount})
        </Button>
      </div>
    </div>
  );
}
