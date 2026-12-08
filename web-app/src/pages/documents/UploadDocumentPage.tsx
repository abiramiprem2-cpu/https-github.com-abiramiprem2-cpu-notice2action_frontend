import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  CloudUpload,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CapturePipelineStepper } from '@/components/documents/CapturePipelineStepper';
import { Badge, Button, Card, CardContent, Input, PageHeader, SegmentedTabs, Textarea } from '@/components/ui';
import { useDocumentCapture, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import {
  detectCaptureFileKind,
  formatFileSize,
  generateQuickPreview,
  validateCaptureFile,
} from '@/utils';

export function UploadDocumentPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    file,
    fileName,
    fileSizeText,
    fileKind,
    previewUrls,
    setFileCapture,
    setManualTextCapture,
    resetCapture,
  } = useDocumentCapture();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'file' | 'paste'>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [manualTitle, setManualTitle] = useState('');
  const [manualText, setManualText] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const processSelectedFile = async (selected: File) => {
    setFileError(null);
    const err = validateCaptureFile(selected);
    if (err) {
      setFileError(err);
      toast.error(err);
      return;
    }

    setIsReadingFile(true);
    try {
      const quick = await generateQuickPreview(selected);
      setFileCapture(selected, quick);
      toast.success(`"${selected.name}" ready for OCR & AI analysis`);
    } catch {
      setFileCapture(selected);
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      void processSelectedFile(selected);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      void processSelectedFile(dropped);
    }
  };

  const handleContinueFile = () => {
    if (!file) {
      setFileError('Please upload a PDF, notice image, text, or DOCX file first.');
      return;
    }
    navigate(ROUTES.PREVIEW);
  };

  const handleAnalyzePastedText = () => {
    if (manualText.trim().length < 20) {
      setManualError('Please paste at least 20 characters of notice text to analyze.');
      return;
    }
    setManualError(null);
    setManualTextCapture(manualTitle.trim() || 'Official Notice Circular', manualText);
    navigate(ROUTES.NOTICE_ANALYSIS);
  };

  const isPdf = fileKind === 'pdf';
  const isImage = fileKind === 'image';

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Document Capture"
        title="Upload Document"
        description="Upload PDFs, notice photos, screenshots, or paste text for OCR & AI action extraction."
        backTo={ROUTES.DASHBOARD}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Camera size={15} />}
            onClick={() => navigate(ROUTES.SCAN)}
          >
            Camera Scanner
          </Button>
        }
      />

      <CapturePipelineStepper activeStep="capture" />

      <SegmentedTabs<'file' | 'paste'>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'file', label: 'Upload Notice File' },
          { value: 'paste', label: 'Paste Notice Text' },
        ]}
      />

      {mode === 'file' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Drag-and-drop Upload Zone */}
          <div className="lg:col-span-7">
            <Card>
              <CardContent className="mt-0 space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex min-h-[260px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                    isDragging
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/30'
                      : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-blue-500'
                  }`}
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-950/80 dark:text-blue-400">
                    <CloudUpload size={28} />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
                    {isDragging ? 'Drop your notice file here' : 'Drag & drop your notice document'}
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                    Supports PDF notices, scanned photos (JPG, PNG, WEBP), plain text (TXT), or DOCX up to 25 MB.
                  </p>

                  <div
                    className="mt-5 flex flex-wrap items-center justify-center gap-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      size="sm"
                      leftIcon={<FolderOpen size={15} />}
                      isLoading={isReadingFile}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Browse Files / PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<ImageIcon size={15} />}
                      onClick={() => imageInputRef.current?.click()}
                    >
                      Pick Notice Photo
                    </Button>
                  </div>
                </div>

                {fileError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    {fileError}
                  </p>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx,application/pdf,image/*,text/plain"
                  onChange={handleFileInputChange}
                  className="hidden"
                />
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileInputChange}
                  className="hidden"
                />
              </CardContent>
            </Card>
          </div>

          {/* Selected File Readiness Card */}
          <div className="lg:col-span-5">
            <Card className="flex h-full flex-col justify-between">
              <CardContent className="mt-0 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Selected Document
                  </h3>
                  {file && (
                    <Badge variant="success" dot>
                      Ready
                    </Badge>
                  )}
                </div>

                {file ? (
                  <div className="space-y-4">
                    {previewUrls[0] && (
                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                        <img
                          src={previewUrls[0]}
                          alt={fileName}
                          loading="lazy"
                          decoding="async"
                          className="h-44 w-full object-contain"
                        />
                      </div>
                    )}

                    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isPdf
                            ? 'bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                            : isImage
                              ? 'bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                              : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                        }`}
                      >
                        {isImage ? <ImageIcon size={18} /> : <FileText size={18} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                          {fileName || file.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {fileSizeText || formatFileSize(file.size)} •{' '}
                          {detectCaptureFileKind(file).toUpperCase()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={resetCapture}
                        title="Remove selected file"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
                      <CheckCircle2 size={15} className="shrink-0 text-blue-600 dark:text-blue-400" />
                      Client-side OCR &amp; AI extraction run privately before saving to your vault.
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-[190px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/60 p-6 text-center dark:border-slate-800 dark:bg-slate-800/30">
                    <FileText size={28} className="text-slate-300 dark:text-slate-600" />
                    <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      No file selected yet. Choose a PDF, notice image, DOCX, or TXT file.
                    </p>
                  </div>
                )}
              </CardContent>

              <div className="mt-4 pt-2">
                <Button
                  fullWidth
                  size="lg"
                  disabled={!file}
                  rightIcon={<ArrowRight size={16} />}
                  onClick={handleContinueFile}
                >
                  Continue to Document Preview
                </Button>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <CardContent className="mt-0 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                <Sparkles size={18} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Direct Notice Text Analyzer
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste email circulars, WhatsApp college announcements, or SMS directives directly.
                </p>
              </div>
            </div>

            <Input
              label="Notice Title (Optional)"
              placeholder="e.g. Semester Examination Fee Circular"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
            />

            <Textarea
              label="Notice Content"
              rows={8}
              placeholder="Paste the complete notice text including dates, issuing authority, fee amounts, and required actions..."
              value={manualText}
              onChange={(e) => {
                setManualText(e.target.value);
                if (manualError) setManualError(null);
              }}
              error={manualError || undefined}
            />

            <div className="flex justify-end">
              <Button
                size="lg"
                rightIcon={<ArrowRight size={16} />}
                onClick={handleAnalyzePastedText}
              >
                Analyze Notice Text
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
