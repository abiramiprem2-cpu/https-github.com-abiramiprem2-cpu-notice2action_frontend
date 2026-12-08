import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CapturePipelineStepper } from '@/components/documents/CapturePipelineStepper';
import { Badge, Button, Card, CardContent, EmptyState, PageHeader, Textarea } from '@/components/ui';
import { useDocumentCapture, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';

export function DocumentPreviewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    hasSession,
    file,
    fileName,
    fileSizeText,
    fileKind,
    previewUrls,
    pageCount,
    rawText,
    extractionMethod,
    extractionWarning,
    isAnalyzing,
    analysisProgress,
    analysisStatus,
    analysisError,
    analysisDraft,
    runAnalysis,
    reanalyzeWithText,
  } = useDocumentCapture();

  const [pageIndex, setPageIndex] = useState(0);
  const [editingOcr, setEditingOcr] = useState(false);
  const [editedText, setEditedText] = useState(rawText);

  useEffect(() => {
    if (!hasSession || analysisDraft || isAnalyzing || !file) return;

    const timer = window.setTimeout(() => {
      void runAnalysis(false);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [hasSession, analysisDraft, isAnalyzing, file, runAnalysis]);

  const handleOpenEditOcr = () => {
    setEditedText(rawText || analysisDraft?.rawOcrText || '');
    setEditingOcr(true);
  };

  const handleApplyEditedOcr = () => {
    reanalyzeWithText(editedText);
    setEditingOcr(false);
    toast.success('Notice text updated & re-analyzed');
  };

  const handleContinue = async () => {
    if (!analysisDraft && !isAnalyzing) {
      const result = await runAnalysis(false);
      if (!result) return;
    }
    navigate(ROUTES.NOTICE_ANALYSIS);
  };

  if (!hasSession) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader
          eyebrow="Document Capture"
          title="Document Preview"
          description="Inspect uploaded pages and extract notice text."
          backTo={ROUTES.UPLOAD}
        />
        <EmptyState
          icon={<FileText size={26} />}
          title="No document loaded for preview"
          description="Scan a notice with your webcam or upload a PDF/image file first."
          action={
            <Button leftIcon={<Upload size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
              Upload Document
            </Button>
          }
        />
      </div>
    );
  }

  const activePreviewUrl = previewUrls[pageIndex] || previewUrls[0];

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Document Capture & OCR"
        title="Document Preview"
        description="Verify captured pages and monitor real-time client-side text extraction."
        backTo={ROUTES.UPLOAD}
        actions={
          file && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              disabled={isAnalyzing}
              onClick={() => void runAnalysis(true)}
            >
              Re-run OCR
            </Button>
          )
        }
      />

      <CapturePipelineStepper activeStep="preview" />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Visual Preview Canvas */}
        <div className="lg:col-span-7">
          <Card>
            <CardContent className="mt-0 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {fileName || 'Notice Document'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {fileSizeText} • {fileKind.toUpperCase()}
                    {pageCount > 1 ? ` • ${pageCount} pages` : ''}
                  </p>
                </div>

                {previewUrls.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pageIndex === 0}
                      onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                    >
                      <ChevronLeft size={14} />
                    </Button>
                    <span className="px-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Page {pageIndex + 1} / {previewUrls.length}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pageIndex >= previewUrls.length - 1}
                      onClick={() => setPageIndex((p) => Math.min(previewUrls.length - 1, p + 1))}
                    >
                      <ChevronRight size={14} />
                    </Button>
                  </div>
                )}
              </div>

              {activePreviewUrl ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                  <img
                    src={activePreviewUrl}
                    alt={`Preview page ${pageIndex + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="max-h-[460px] w-full object-contain p-2"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
                  <p className="mb-2 font-bold text-slate-900 dark:text-slate-100">
                    Document Text Preview
                  </p>
                  <p className="max-h-[340px] overflow-y-auto whitespace-pre-wrap">
                    {rawText || 'Extracting readable content...'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* OCR Status & Extracted Text Correction Panel */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardContent className="mt-0 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={17} className="text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    OCR &amp; Extraction Status
                  </h3>
                </div>
                {analysisDraft ? (
                  <Badge variant="success" dot>
                    Complete
                  </Badge>
                ) : isAnalyzing ? (
                  <Badge variant="primary" dot>
                    {analysisProgress}%
                  </Badge>
                ) : null}
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${analysisDraft ? 100 : analysisProgress}%` }}
                  />
                </div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {analysisStatus}
                </p>
              </div>

              {analysisError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {analysisError}
                </div>
              )}

              {extractionWarning && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{extractionWarning}</span>
                </div>
              )}

              {analysisDraft && !editingOcr && (
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 size={14} />
                      Detected: {analysisDraft.actions.length} actions ({extractionMethod || 'ocr'})
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenEditOcr}
                      className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                    >
                      Edit OCR Text
                    </button>
                  </div>
                  <p className="line-clamp-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {rawText || analysisDraft.rawOcrText}
                  </p>
                </div>
              )}

              {editingOcr && (
                <div className="space-y-3">
                  <Textarea
                    label="Edit Extracted Notice Text"
                    rows={7}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditingOcr(false)}>
                      Cancel
                    </Button>
                    <Button size="sm" onClick={handleApplyEditedOcr}>
                      Apply &amp; Re-Analyze
                    </Button>
                  </div>
                </div>
              )}

              <Button
                fullWidth
                size="lg"
                isLoading={isAnalyzing}
                rightIcon={!isAnalyzing ? <ArrowRight size={16} /> : undefined}
                onClick={() => void handleContinue()}
              >
                {isAnalyzing ? `Analyzing Document (${analysisProgress}%)` : 'Continue to Notice Analysis'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
