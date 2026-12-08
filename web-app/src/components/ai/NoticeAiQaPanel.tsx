import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Copy,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { aiService } from '@/services';
import {
  answerNoticeQuestionOffline,
  clearNoticeChatHistory,
  getNoticeChatHistory,
  saveNoticeChatHistory,
  type NoticeAnalysisDraft,
  type NoticeQaMessage,
} from '@/utils';

export interface NoticeAiQaPanelProps {
  documentTitle: string;
  documentText: string;
  suggestionChips?: string[];
  offlineDraft?: NoticeAnalysisDraft | null;
  compact?: boolean;
}

const DEFAULT_CHIPS = [
  'When is the deadline?',
  'What tasks are required?',
  'Any fine or penalty?',
  'Who issued this notice?',
  'What documents to submit?',
];

function sourceLabel(source: string): { label: string; variant: 'indigo' | 'primary' | 'neutral' } {
  if (source === 'gemini_ai') return { label: 'Gemini AI', variant: 'indigo' };
  if (source === 'offline_fallback') return { label: 'Offline Fallback', variant: 'neutral' };
  if (source === 'general_assistant') return { label: 'General Assistant', variant: 'neutral' };
  return { label: 'Notice Intelligence Engine', variant: 'primary' };
}

export function FormattedAiAnswer({ text }: { text: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);

  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('•') || trimmed.startsWith('- ')) {
          const bulletText = trimmed.replace(/^[•-]\s*/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-purple-600 dark:bg-purple-400" />
              <span>{bulletText}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="font-medium">
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

export function NoticeAiQaPanel({
  documentTitle,
  documentText,
  suggestionChips = DEFAULT_CHIPS,
  offlineDraft = null,
  compact = false,
}: NoticeAiQaPanelProps) {
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [questionInput, setQuestionInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [failedQuery, setFailedQuery] = useState<{ question: string; error: string } | null>(null);
  const [history, setHistory] = useState<NoticeQaMessage[]>(() =>
    getNoticeChatHistory(userId, documentTitle)
  );

  // Synchronize stored chat thread when selected document changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHistory(getNoticeChatHistory(userId, documentTitle));
      setFailedQuery(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [documentTitle, userId]);

  const submitQuery = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || isLoading) return;

    setIsLoading(true);
    setFailedQuery(null);

    try {
      const res = await aiService.askNotice({
        question: q,
        document_text: documentText,
        document_title: documentTitle || 'Notice',
        user_id: userId,
      });

      const entry: NoticeQaMessage = {
        id: crypto.randomUUID(),
        question: q,
        answer: res.answer,
        source: res.source || 'notice_intelligence_engine',
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setHistory((prev) => {
        const next = [entry, ...prev];
        saveNoticeChatHistory(userId, documentTitle, next);
        return next;
      });
      setQuestionInput('');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Notice2Action AI backend.';
      setFailedQuery({ question: q, error: message });
      toast.error(message, 'AI Query Failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUseOfflineFallback = () => {
    if (!failedQuery || !offlineDraft) return;
    const offlineAnswer = answerNoticeQuestionOffline(failedQuery.question, offlineDraft);
    const entry: NoticeQaMessage = {
      id: crypto.randomUUID(),
      question: failedQuery.question,
      answer: offlineAnswer,
      source: 'offline_fallback',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setHistory((prev) => {
      const next = [entry, ...prev];
      saveNoticeChatHistory(userId, documentTitle, next);
      return next;
    });
    setFailedQuery(null);
  };

  const handleClearHistory = () => {
    clearNoticeChatHistory(userId, documentTitle);
    setHistory([]);
    setFailedQuery(null);
    toast.info('Cleared notice Q&A conversation history');
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuery(questionInput);
  };

  return (
    <Card>
      <CardContent className="mt-0 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/70 dark:text-purple-400">
              <MessageSquare size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Ask AI About This Notice
              </h3>
              <p className="text-xs text-purple-700 dark:text-purple-400">
                Grounded Q&amp;A via Notice2Action AI Backend
              </p>
            </div>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              title="Clear conversation history"
            >
              <Trash2 size={12} />
              Clear ({history.length})
            </button>
          )}
        </div>

        {/* Suggestion Chips */}
        <div className="flex flex-wrap gap-1.5">
          {suggestionChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isLoading}
              onClick={() => {
                setQuestionInput(chip);
                void submitQuery(chip);
              }}
              className="rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-[11px] font-semibold text-purple-700 transition-colors hover:bg-purple-100 disabled:opacity-50 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-300 cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Query Submission Form */}
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
          <Input
            placeholder="Ask about deadlines, fees, required docs, authority..."
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            disabled={isLoading}
            containerClassName="flex-1"
          />
          <Button
            type="submit"
            isLoading={isLoading}
            disabled={!questionInput.trim()}
            aria-label="Submit AI question"
          >
            <Send size={15} />
          </Button>
        </form>

        {/* Loading State Indicator */}
        {isLoading && (
          <div className="flex items-center gap-2.5 rounded-xl border border-purple-200 bg-purple-50/70 px-3.5 py-2.5 text-xs font-medium text-purple-800 dark:border-purple-900/60 dark:bg-purple-950/30 dark:text-purple-200">
            <Loader2 size={15} className="animate-spin shrink-0" />
            <span>Querying Notice2Action AI Engine for &ldquo;{documentTitle}&rdquo;...</span>
          </div>
        )}

        {/* Error Banner with Explicit Retry */}
        {failedQuery && !isLoading && (
          <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/90 p-3 dark:border-red-900/60 dark:bg-red-950/30">
            <div className="flex items-start gap-2 text-xs text-red-800 dark:text-red-200">
              <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
              <div className="space-y-0.5">
                <p className="font-bold">Could not get AI response</p>
                <p className="text-[11px] opacity-90">{failedQuery.error}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="danger"
                size="sm"
                leftIcon={<RotateCcw size={13} />}
                onClick={() => void submitQuery(failedQuery.question)}
              >
                Retry Query
              </Button>
              {offlineDraft && (
                <Button variant="outline" size="sm" onClick={handleUseOfflineFallback}>
                  Use Offline Answer
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Conversation History Thread */}
        {history.length > 0 && (
          <div
            className={`space-y-2.5 overflow-y-auto pr-0.5 ${
              compact ? 'max-h-72' : 'max-h-[420px]'
            }`}
          >
            {history.map((item) => {
              const badge = sourceLabel(item.source);
              return (
                <div
                  key={item.id}
                  className="space-y-2 rounded-xl border border-purple-200/80 bg-purple-50/50 p-3.5 dark:border-purple-900/50 dark:bg-purple-950/25"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-purple-950 dark:text-purple-100">
                      Q: {item.question}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(item.answer);
                          toast.success('AI response copied');
                        }}
                        aria-label="Copy AI response"
                        title="Copy response"
                        className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Copy size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Lightbulb
                      size={14}
                      className="mt-0.5 shrink-0 text-purple-600 dark:text-purple-400"
                    />
                    <div className="min-w-0 flex-1">
                      <FormattedAiAnswer text={item.answer} />
                    </div>
                  </div>

                  <p className="text-right text-[10px] text-slate-400 dark:text-slate-500">
                    {item.createdAt}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
