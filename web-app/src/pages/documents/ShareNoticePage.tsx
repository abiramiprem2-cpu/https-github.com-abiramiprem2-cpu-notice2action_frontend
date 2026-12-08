import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  FileText,
  Link as LinkIcon,
  Mail,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  SkeletonCard,
} from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService } from '@/services';
import type { NoticeDocument } from '@/types';
import { formatNoticeShareSummary, shareViaBrowserOrClipboard } from '@/utils';

export function ShareNoticePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [documentRecord, setDocumentRecord] = useState<NoticeDocument | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    documentService
      .fetchDocuments(userId)
      .then((docs) => {
        if (!active) return;
        const numericId = Number(id);
        const found =
          docs.find((d) => Number.isFinite(numericId) && d.id === numericId) || docs[0] || null;
        setDocumentRecord(found);
      })
      .catch(() => {
        if (active) setDocumentRecord(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, userId]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
      </div>
    );
  }

  if (!documentRecord) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader eyebrow="Sharing" title="Share Notice" backTo={ROUTES.DOCUMENTS} />
        <EmptyState
          icon={<FileText size={26} />}
          title="No Notice Selected to Share"
          description="Select an existing notice from My Documents to share its summary and deadlines."
          action={<Button onClick={() => navigate(ROUTES.DOCUMENTS)}>Go to My Documents</Button>}
        />
      </div>
    );
  }

  const shareSummary = formatNoticeShareSummary(documentRecord);
  const detailUrl = `${window.location.origin}/documents/${documentRecord.id || id}`;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard?.writeText(shareSummary);
      setShareFeedback('Complete notice summary copied to clipboard.');
      toast.success('Summary copied to clipboard');
    } catch {
      toast.warning('Clipboard access was denied. Select and copy the text manually.');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(detailUrl);
      setShareFeedback('Direct workspace notice link copied to clipboard.');
      toast.success('Notice link copied');
    } catch {
      toast.warning('Clipboard access was denied. Copy the URL from your address bar.');
    }
  };

  const handleNativeShare = async () => {
    const mode = await shareViaBrowserOrClipboard({
      title: documentRecord.document_title,
      text: shareSummary,
      url: detailUrl,
    });
    if (mode === 'shared') {
      setShareFeedback('Shared using system share sheet.');
    } else {
      setShareFeedback('System share unsupported here — copied summary & link to clipboard.');
      toast.info('Copied notice summary to clipboard');
    }
  };

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Notice Sharing"
        title="Share Notice"
        description="Send plain-language notice summaries, deadlines, and action lists via browser share, email, or WhatsApp."
        backTo={`/documents/${documentRecord.id || id}`}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <Card>
            <CardContent className="mt-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="primary">{documentRecord.category || 'Official Notice'}</Badge>
                {documentRecord.days_remaining && (
                  <Badge variant="danger">{documentRecord.days_remaining}</Badge>
                )}
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                {documentRecord.document_title}
              </h2>
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-sans text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
                {shareSummary}
              </pre>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3 lg:col-span-6">
          <Card variant="interactive" onClick={() => void handleNativeShare()}>
            <CardContent className="mt-0 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                  <Share2 size={18} />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Share via Device / Browser
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Opens native Web Share sheet or copies fallback text
                  </p>
                </div>
              </div>
              <ArrowRight size={16} className="text-blue-600" />
            </CardContent>
          </Card>

          <Card variant="interactive" onClick={() => void handleCopySummary()}>
            <CardContent className="mt-0 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <Copy size={18} />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Copy Full Summary &amp; Actions
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Includes deadlines, issuing authority &amp; checklist
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">Copy</span>
            </CardContent>
          </Card>

          <Card variant="interactive" onClick={() => void handleCopyLink()}>
            <CardContent className="mt-0 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <LinkIcon size={18} />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Copy Notice Workspace Link
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {detailUrl}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">Copy</span>
            </CardContent>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href={`mailto:?subject=${encodeURIComponent(documentRecord.document_title)}&body=${encodeURIComponent(shareSummary)}`}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
            >
              <Mail size={18} className="text-blue-600" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Email Notice</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Open mail client</p>
              </div>
            </a>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareSummary)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
            >
              <MessageCircle size={18} className="text-emerald-600" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">WhatsApp</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Share via WhatsApp</p>
              </div>
            </a>
          </div>

          {shareFeedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>{shareFeedback}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
