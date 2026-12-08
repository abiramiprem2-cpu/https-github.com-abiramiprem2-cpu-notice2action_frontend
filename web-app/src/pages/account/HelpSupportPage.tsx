import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  HelpCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { Button, Card, CardContent, PageHeader } from '@/components/ui';
import { ROUTES } from '@/routes/routeConfig';
import { APP_CONFIG } from '@/utils';

interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  tag: string;
}

const FAQ_ENTRIES: FaqEntry[] = [
  {
    id: 'capture',
    question: 'How do I capture or upload a notice document?',
    answer:
      'Open Scan Notice to capture via your webcam with alignment guides, or open Upload Document to drag-and-drop a PDF, JPG, PNG, WEBP, TXT, or DOCX file—or paste notice text directly.',
    tag: 'Capture',
  },
  {
    id: 'ocr-ai',
    question: 'How does OCR & AI Notice Analysis work?',
    answer:
      'Notice2Action extracts PDF text layers or runs client-side Tesseract OCR on images/scans privately in your browser, synthesizes plain-language summaries (English + தமிழ்), detects deadlines, and extracts actionable tasks. You can also ask follow-up questions powered by the backend Notice AI assistant.',
    tag: 'AI & OCR',
  },
  {
    id: 'tasks',
    question: 'Can I edit extracted tasks, checklists, or deadlines?',
    answer:
      'Yes. In Review Suggested Actions you can customize titles, due dates, priorities, or add/remove tasks before saving. Once saved, open My Tasks or any Task Details page to edit fields, manage sub-checklists, or mark items completed.',
    tag: 'Tasks',
  },
  {
    id: 'security',
    question: 'How does Document PIN Lock & Phone OTP recovery work?',
    answer:
      'Sensitive or financial notices can be marked as locked. Opening a locked document requires your Document Security PIN. You can configure or reset your PIN anytime in Settings & Privacy using Phone OTP verification.',
    tag: 'Security',
  },
  {
    id: 'calendar',
    question: 'How do Reminders and Calendar sync work in the browser?',
    answer:
      'Confirmed tasks create local browser alerts synced via the backend reminders API. On Documents and Task Details you can also export any deadline directly to Google Calendar or download a standard .ics calendar file.',
    tag: 'Schedule',
  },
];

export function HelpSupportPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string>('capture');

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return FAQ_ENTRIES;
    return FAQ_ENTRIES.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.tag.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  return (
    <div className="space-y-6 animate-n2a-fade">
      <PageHeader
        eyebrow="Support"
        title="Help & Support"
        description="Usage guides, interactive FAQs, and quick workspace links for Notice2Action Web."
        backTo={ROUTES.PROFILE}
      />

      {/* Quick Action Guides */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card variant="interactive" onClick={() => navigate(ROUTES.UPLOAD)}>
          <CardContent className="mt-0 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
              <Upload size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Upload a Notice
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PDF, image scan, or text
              </p>
            </div>
          </CardContent>
        </Card>

        <Card variant="interactive" onClick={() => navigate(ROUTES.DOCUMENTS)}>
          <CardContent className="mt-0 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
              <FileText size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Document Vault
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Search &amp; AI notice Q&amp;A
              </p>
            </div>
          </CardContent>
        </Card>

        <Card variant="interactive" onClick={() => navigate(ROUTES.SETTINGS)}>
          <CardContent className="mt-0 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
              <ShieldCheck size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                PIN &amp; Security
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                OTP verification &amp; privacy
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* FAQ Accordion */}
      <Card>
        <CardContent className="mt-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <HelpCircle size={18} className="text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search help topics..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {filteredFaqs.map((faq) => {
              const isExpanded = openId === faq.id;
              return (
                <div key={faq.id} className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setOpenId(isExpanded ? '' : faq.id)}
                    className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {faq.question}
                    </span>
                    {isExpanded ? (
                      <ChevronUp size={16} className="shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown size={16} className="shrink-0 text-slate-400" />
                    )}
                  </button>
                  {isExpanded && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
            {filteredFaqs.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                No matching help articles found.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Footer Info */}
      <Card>
        <CardContent className="mt-0 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" showWordmark={false} />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Notice2Action • v1.0.0
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Backend API: {APP_CONFIG.backendBaseUrl}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Sparkles size={14} />}
            onClick={() => navigate(ROUTES.DASHBOARD)}
          >
            Back to Workspace
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
