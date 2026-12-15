import { useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileUp,
  Lock,
  PlusCircle,
  Send,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, PageHeader } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import {
  MULTI_DOC_TYPES,
  multiDocService,
  type AskDocumentResponse,
  type ClassificationResponse,
  type MultiDocAnalysisResponse,
} from '@/services/multiDocService';
import { taskService } from '@/services/taskService';
import { extractNoticeDocumentText } from '@/utils/ocrExtractor';

export function SmartMultiDocPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const userId = user?.id ?? 0;

  const [docTitle, setDocTitle] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [documentId, setDocumentId] = useState(0);
  const [isWorking, setIsWorking] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [classification, setClassification] = useState<ClassificationResponse | null>(null);
  const [selectedType, setSelectedType] = useState<string>('');
  const [analysis, setAnalysis] = useState<MultiDocAnalysisResponse | null>(null);

  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [askResponse, setAskResponse] = useState<AskDocumentResponse | null>(null);
  const [savingTasks, setSavingTasks] = useState(false);

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsWorking(true);
    setAnalysis(null);
    setAskResponse(null);
    setStatusMessage('Extracting text via OCR...');

    try {
      let localText = '';
      try {
        const ocr = await extractNoticeDocumentText(file, (p) => {
          setStatusMessage(p.status);
        });
        localText = ocr.text || '';
      } catch {
        localText = '';
      }

      setStatusMessage('Uploading document to backend...');
      const uploadRes = await multiDocService.uploadDocumentAndOcr(
        userId,
        file,
        localText,
        docTitle.trim()
      );
      const finalText = uploadRes.extracted_text || localText;
      const finalTitle = uploadRes.document_title || file.name.replace(/\.[^/.]+$/, '');

      setDocumentId(uploadRes.document_id || 0);
      setDocTitle(finalTitle);
      setExtractedText(finalText);

      if (finalText.trim()) {
        setStatusMessage('Classifying document type...');
        const cls = await multiDocService.classifyDocument(finalTitle, finalText);
        setClassification(cls);
        setSelectedType(cls.doc_type);

        if (!cls.needs_confirmation) {
          setStatusMessage(`Running ${cls.doc_type} analysis...`);
          const res = await multiDocService.analyzeDocument({
            userId,
            documentId: uploadRes.document_id || 0,
            title: finalTitle,
            text: finalText,
            docType: cls.doc_type,
          });
          setAnalysis(res);
          setStatusMessage(`Analysis complete (${res.doc_type})`);
        } else {
          setStatusMessage('Please confirm the document category below.');
        }
      } else {
        setStatusMessage('No readable text extracted. You can paste/edit text below and click Analyze.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload/analyze document');
      setStatusMessage('');
    } finally {
      setIsWorking(false);
      event.target.value = '';
    }
  };

  const handleClassifyAndAnalyze = async (overrideType?: string) => {
    if (!extractedText.trim()) {
      toast.warning('Please upload a file or paste document text first.');
      return;
    }
    setIsWorking(true);
    setStatusMessage('Running AI classification & domain analysis...');
    try {
      const title = docTitle.trim() || 'Uploaded Document';
      const cls = await multiDocService.classifyDocument(title, extractedText);
      setClassification(cls);
      const resolvedType = overrideType || selectedType || cls.doc_type;
      setSelectedType(resolvedType);

      const res = await multiDocService.analyzeDocument({
        userId,
        documentId,
        title,
        text: extractedText,
        docType: resolvedType,
      });
      setAnalysis(res);
      setStatusMessage(`Analysis complete (${res.doc_type})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Analysis failed');
      setStatusMessage('');
    } finally {
      setIsWorking(false);
    }
  };

  const handleAskDocument = async () => {
    if (!question.trim() || !extractedText.trim()) return;
    setIsAsking(true);
    try {
      const res = await multiDocService.askDocumentWithEvidence(
        docTitle.trim() || 'Document',
        extractedText,
        question.trim()
      );
      setAskResponse(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to query document');
    } finally {
      setIsAsking(false);
    }
  };

  const handleSaveActionsToTasks = async () => {
    if (!analysis?.actions?.length || userId <= 0) return;
    setSavingTasks(true);
    try {
      for (const act of analysis.actions) {
        await taskService.saveTask({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          user_id: userId,
          document_id: documentId > 0 ? documentId : null,
          title: act.title,
          description: act.description,
          dateTime: act.date_time || analysis.primary_deadline || '',
          priority: act.priority || 'Medium',
          status: 'pending',
          category: analysis.doc_type || 'Notices',
          checklist: [],
        });
      }
      toast.success(`Saved ${analysis.actions.length} action(s) to My Tasks`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save tasks');
    } finally {
      setSavingTasks(false);
    }
  };

  const renderStructuredInsights = (insights: Record<string, unknown>) => {
    const entries = Object.entries(insights).filter(([k]) => k !== 'module');
    return (
      <div className="space-y-3">
        {entries.map(([key, value]) => {
          const label = key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          if (Array.isArray(value) && value.length > 0) {
            return (
              <div key={key} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {label}
                </p>
                <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {value.map((item, idx) => {
                    if (typeof item === 'object' && item !== null) {
                      const obj = item as Record<string, string>;
                      return (
                        <li key={idx}>
                          • <span className="font-semibold">{obj.metric || 'Item'}:</span> {obj.value}{' '}
                          {obj.status ? <span className="text-amber-600 dark:text-amber-400">({obj.status})</span> : null}
                        </li>
                      );
                    }
                    return <li key={idx}>• {String(item)}</li>;
                  })}
                </ul>
              </div>
            );
          }
          if (typeof value === 'string' && value.trim()) {
            return (
              <p key={key} className="text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{label}:</span> {value}
              </p>
            );
          }
          return null;
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Multi-Document AI Hub"
        description="Upload Medical, Bank, Insurance, Education, Legal, or Notice documents for classification, domain analysis, and evidence-backed Q&A."
        actions={
          <Button
            variant="secondary"
            leftIcon={<BarChart3 size={16} />}
            onClick={() => navigate(ROUTES.DOC_INSIGHTS)}
          >
            Charts & Compare
          </Button>
        }
      />

      {/* Step 1: Upload & OCR */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              1. Upload Any Document (PDF, Image, or Text)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supports client + server OCR extraction with editable text verification.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700">
            <FileUp size={15} />
            <span>Choose File</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
              onChange={handleFileSelected}
              className="hidden"
              disabled={isWorking}
            />
          </label>
        </div>

        {statusMessage ? (
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{statusMessage}</p>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Document Title
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="e.g., Blood Test Report, HDFC Statement, Insurance Policy..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Extracted OCR Text (Editable)
            </label>
            <textarea
              rows={5}
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              placeholder="Extracted text will appear here, or paste document text to classify and analyze..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            />
          </div>
        </div>

        <Button
          variant="primary"
          leftIcon={<Sparkles size={15} />}
          onClick={() => handleClassifyAndAnalyze()}
          disabled={isWorking}
        >
          {isWorking ? 'Processing...' : 'Classify & Analyze Document'}
        </Button>
      </Card>

      {/* Step 2: AI Classification & Confirmation */}
      {classification ? (
        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              2. AI Document Classification
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                classification.needs_confirmation
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
              }`}
            >
              {Math.round(classification.confidence * 100)}% confidence
            </span>
          </div>

          {classification.needs_confirmation ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle size={15} className="shrink-0" />
              <span>Classification is uncertain. Please confirm or select the right category:</span>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {MULTI_DOC_TYPES.map((type) => {
              const active = selectedType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setSelectedType(type);
                    handleClassifyAndAnalyze(type);
                  }}
                  className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </Card>
      ) : null}

      {/* Step 3: Domain-Specific Analysis */}
      {analysis ? (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              3. {analysis.doc_type} Analysis & Insights
            </h2>
            {analysis.primary_deadline ? (
              <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                Deadline / Key Date: {analysis.primary_deadline}
              </span>
            ) : null}
          </div>

          {analysis.ocr_quality?.is_low_quality ? (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{analysis.ocr_quality.warning}</span>
            </div>
          ) : null}

          {analysis.is_sensitive ? (
            <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
              <Lock size={15} className="shrink-0" />
              <span>
                Sensitive {analysis.doc_type} document flagged for privacy protection. Manage your Document PIN in Settings & Privacy.
              </span>
            </div>
          ) : null}

          <div className="whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200">
            {analysis.summary}
          </div>

          {renderStructuredInsights(analysis.structured_insights || {})}

          {analysis.actions?.length ? (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Suggested Next Steps
                </h3>
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<PlusCircle size={14} />}
                  onClick={handleSaveActionsToTasks}
                  disabled={savingTasks}
                >
                  {savingTasks ? 'Saving...' : 'Save to My Tasks'}
                </Button>
              </div>
              <div className="space-y-2">
                {analysis.actions.map((act, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-blue-600" />
                    <div className="text-xs">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{act.title}</p>
                      {act.date_time ? (
                        <p className="text-slate-500 dark:text-slate-400">Due: {act.date_time}</p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Step 4: Ask Your Document with Evidence */}
      {extractedText.trim() ? (
        <Card className="p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            4. Ask Your Document (Evidence-Grounded)
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAskDocument()}
              placeholder="Ask about amounts, lab values, clauses, deadlines, or policy terms..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <Button
              variant="primary"
              leftIcon={<Send size={14} />}
              onClick={handleAskDocument}
              disabled={isAsking || !question.trim()}
            >
              {isAsking ? 'Asking...' : 'Ask'}
            </Button>
          </div>

          {askResponse ? (
            <div
              className={`space-y-2 rounded-xl border p-4 text-xs ${
                askResponse.is_missing_or_uncertain
                  ? 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase text-slate-600 dark:text-slate-300">
                  Confidence: {askResponse.confidence}
                </span>
              </div>
              <p className="whitespace-pre-line text-sm text-slate-900 dark:text-slate-100">
                {askResponse.answer}
              </p>
              {askResponse.evidence?.length ? (
                <div className="border-t border-slate-200 pt-2 dark:border-slate-700">
                  <p className="mb-1 font-semibold text-slate-600 dark:text-slate-400">
                    Evidence from uploaded document:
                  </p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                    {askResponse.evidence.map((ev, i) => (
                      <li key={i}>
                        Line {ev.line_number}: &ldquo;{ev.quote}&rdquo;
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
