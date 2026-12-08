import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  ExternalLink,
  FileText,
  Info,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { NoticeAiQaPanel } from '@/components/ai';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  SkeletonCard,
} from '@/components/ui';
import { useAuth, useDebouncedValue } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService } from '@/services';
import type { NoticeDocument } from '@/types';

export function AiAssistantPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [documents, setDocuments] = useState<NoticeDocument[]>([]);
  const [selectedDocKey, setSelectedDocKey] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebouncedValue(searchQuery, 180);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    documentService
      .fetchDocuments(userId)
      .then((docs) => {
        if (!active) return;
        setDocuments(docs);
        if (docs[0]) {
          setSelectedDocKey(String(docs[0].id || docs[0].document_title));
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load notices from backend.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const filteredDocs = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (d) =>
        d.document_title.toLowerCase().includes(q) ||
        (d.issuing_authority || '').toLowerCase().includes(q) ||
        (d.category || '').toLowerCase().includes(q)
    );
  }, [debouncedQuery, documents]);

  const activeDoc =
    documents.find((d) => String(d.id || d.document_title) === selectedDocKey) ||
    filteredDocs[0] ||
    null;

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Notice2Action Intelligence"
        title="AI Notice Assistant"
        description="Ask grounded questions about any uploaded notice using the existing PHP Notice Intelligence Engine & server Gemini integration."
        backTo={ROUTES.DASHBOARD}
        actions={
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Upload size={14} />}
            onClick={() => navigate(ROUTES.UPLOAD)}
          >
            Upload New Notice
          </Button>
        }
      />

      {/* Transparent Architecture Note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/80 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
        <Info size={16} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
        <span>
          <strong>Backend Grounded Pipeline:</strong> Queries submit the selected notice text to{' '}
          <code className="rounded bg-blue-100 px-1 py-0.5 dark:bg-blue-900">
            POST ai/ask_notice.php
          </code>{' '}
          (using Gemini 1.5 Flash if configured server-side, or the PHP NLP Notice Intelligence Engine) and log exchanges to{' '}
          <code className="rounded bg-blue-100 px-1 py-0.5 dark:bg-blue-900">
            notice_chat_logs
          </code>
          . Notice2Action does not run a separate local SLM or vector RAG database.
        </span>
      </div>

      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SkeletonCard />
          </div>
          <div className="lg:col-span-7">
            <SkeletonCard />
          </div>
        </div>
      ) : error ? (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardContent className="mt-0 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-red-700 dark:text-red-400">
                Could not load notices for AI context
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">{error}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.location.reload()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : documents.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={28} />}
          title="No Uploaded Notices Yet"
          description="Upload or scan a notice document first so Notice2Action AI can answer grounded questions about deadlines, fines, fees, and enclosures."
          action={
            <Button leftIcon={<Upload size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
              Upload or Scan First Notice
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Panel: Notice Selector */}
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardContent className="mt-0 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Select Notice Context
                  </h2>
                  <Badge variant="primary">{documents.length} Saved</Badge>
                </div>

                <div className="relative">
                  <Search
                    size={15}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter saved notices..."
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-0.5">
                  {filteredDocs.map((doc, idx) => {
                    const key = String(doc.id || doc.document_title);
                    const isSelected = activeDoc && String(activeDoc.id || activeDoc.document_title) === key;

                    return (
                      <button
                        key={`${key}-${idx}`}
                        type="button"
                        onClick={() => setSelectedDocKey(key)}
                        className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-purple-500 bg-purple-50/70 dark:border-purple-500 dark:bg-purple-950/30'
                            : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                            <FileText size={14} className="shrink-0 text-purple-600 dark:text-purple-400" />
                            {doc.document_title}
                          </span>
                          {doc.days_remaining && (
                            <Badge variant="danger">{doc.days_remaining}</Badge>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Building2 size={11} />
                            {doc.issuing_authority || 'Administrative Office'}
                          </span>
                          {doc.primary_deadline && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={11} />
                              {doc.primary_deadline}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeDoc && (
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    rightIcon={<ExternalLink size={13} />}
                    onClick={() => navigate(`/documents/${activeDoc.id || 1}`)}
                  >
                    Inspect Full Notice Record
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Panel: Interactive AI Q&A */}
          <div className="lg:col-span-7">
            {activeDoc && (
              <NoticeAiQaPanel
                documentTitle={activeDoc.document_title}
                documentText={
                  activeDoc.raw_ocr_text ||
                  activeDoc.simple_explanation ||
                  activeDoc.key_summary ||
                  ''
                }
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
