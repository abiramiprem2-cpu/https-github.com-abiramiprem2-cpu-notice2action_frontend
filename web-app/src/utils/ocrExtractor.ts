type PdfJsModule = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<PdfJsModule> | null = null;

async function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjsLib, workerMod]) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
      return pdfjsLib;
    });
  }
  return pdfjsPromise;
}

export type CaptureFileKind = 'image' | 'pdf' | 'text' | 'docx' | 'other';

export interface ExtractionResult {
  text: string;
  previewUrls: string[];
  pageCount: number;
  method: 'pdf-text' | 'pdf-ocr' | 'image-ocr' | 'text-read' | 'docx-xml' | 'manual';
  warning?: string;
}

export interface ExtractionProgress {
  progress: number;
  status: string;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Document ready';
  const kb = bytes / 1024;
  const mb = kb / 1024;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  if (kb >= 1) return `${Math.round(kb)} KB`;
  return `${bytes} B`;
}

export function detectCaptureFileKind(file: File): CaptureFileKind {
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();

  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif)$/i.test(name)) {
    return 'image';
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    name.endsWith('.docx')
  ) {
    return 'docx';
  }
  if (mime.startsWith('text/') || /\.(txt|md|csv|log)$/i.test(name)) {
    return 'text';
  }
  return 'other';
}

export function validateCaptureFile(file: File): string | null {
  const maxBytes = 25 * 1024 * 1024; // 25 MB safeguard
  if (file.size === 0) {
    return 'The selected file is empty (0 bytes).';
  }
  if (file.size > maxBytes) {
    return 'File exceeds the 25 MB limit. Please upload a smaller notice file.';
  }

  const kind = detectCaptureFileKind(file);
  if (kind === 'other') {
    return 'Unsupported format. Please upload PDF, JPG, PNG, WEBP, TXT, or DOCX — or paste notice text directly.';
  }
  return null;
}

async function runImageOcrOnSource(
  imageSource: string | HTMLCanvasElement | Blob,
  onProgress?: (p: ExtractionProgress) => void,
  startPct = 20,
  endPct = 92
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
        const mapped = Math.round(startPct + msg.progress * (endPct - startPct));
        onProgress?.({
          progress: mapped,
          status: `Running client-side Tesseract OCR (${Math.round(msg.progress * 100)}%)...`,
        });
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(imageSource);
    return (text || '').trim();
  } finally {
    await worker.terminate();
  }
}

async function renderPdfPagesAndExtractText(
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<ExtractionResult> {
  onProgress?.({ progress: 12, status: 'Loading PDF document...' });
  const [pdfjsLib, buffer] = await Promise.all([loadPdfJs(), file.arrayBuffer()]);
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pageCount = pdf.numPages;
  const maxPreviewPages = Math.min(pageCount, 3);
  const previewUrls: string[] = [];
  const extractedPagesText: string[] = [];
  const canvasForOcr: HTMLCanvasElement[] = [];

  for (let i = 1; i <= maxPreviewPages; i += 1) {
    onProgress?.({
      progress: 15 + Math.round((i / maxPreviewPages) * 35),
      status: `Rendering PDF page ${i} of ${maxPreviewPages}...`,
    });

    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.75 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (context) {
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvasContext: context, viewport, canvas }).promise;
      previewUrls.push(canvas.toDataURL('image/png'));
      canvasForOcr.push(canvas);
    }

    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (pageText) {
      extractedPagesText.push(pageText);
    }
  }

  // Extract remaining text-only pages cleanly if > 3 pages (supports >10-page reports up to 50 pages)
  const maxTextPages = Math.min(pageCount, 50);
  for (let i = maxPreviewPages + 1; i <= maxTextPages; i += 1) {
    onProgress?.({
      progress: 50 + Math.round(((i - maxPreviewPages) / Math.max(1, maxTextPages - maxPreviewPages)) * 30),
      status: `Extracting text from PDF page ${i} of ${maxTextPages}...`,
    });
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) {
      extractedPagesText.push(pageText);
    }
  }

  const combinedText = extractedPagesText.join('\n').trim();
  if (combinedText.length >= 30) {
    onProgress?.({ progress: 95, status: 'PDF text layer extracted successfully.' });
    return {
      text: combinedText,
      previewUrls,
      pageCount,
      method: 'pdf-text',
    };
  }

  // Scanned PDF fallback: render remaining pages up to 20 and run Tesseract OCR
  const maxScannedOcrPages = Math.min(pageCount, 20);
  for (let i = maxPreviewPages + 1; i <= maxScannedOcrPages; i += 1) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (context) {
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvasContext: context, viewport, canvas }).promise;
      canvasForOcr.push(canvas);
    }
  }
  if (canvasForOcr.length > 0) {
    onProgress?.({ progress: 55, status: 'Scanned PDF detected. Running visual OCR...' });
    const ocrTexts: string[] = [];
    for (let idx = 0; idx < canvasForOcr.length; idx += 1) {
      const start = 55 + Math.round((idx / canvasForOcr.length) * 38);
      const end = 55 + Math.round(((idx + 1) / canvasForOcr.length) * 38);
      const pageOcr = await runImageOcrOnSource(canvasForOcr[idx], onProgress, start, end);
      if (pageOcr) ocrTexts.push(pageOcr);
    }
    const mergedOcr = ocrTexts.join('\n\n').trim();
    return {
      text: mergedOcr,
      previewUrls,
      pageCount,
      method: 'pdf-ocr',
      warning: mergedOcr
        ? undefined
        : 'Could not detect clear text in the scanned PDF. You can edit the extracted text manually.',
    };
  }

  return {
    text: '',
    previewUrls,
    pageCount,
    method: 'pdf-text',
    warning: 'No readable text layer found in PDF. Please type or paste the notice text.',
  };
}

/**
 * Lightweight browser-native ZIP entry reader using DecompressionStream
 * to extract text from `word/document.xml` in uncompressed/deflated DOCX files.
 */
async function extractDocxText(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  let offset = 0;

  while (offset + 30 < bytes.length) {
    const signature = view.getUint32(offset, true);
    if (signature !== 0x04034b50) break;

    const method = view.getUint16(offset + 8, true);
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);

    const nameStart = offset + 30;
    const nameBytes = bytes.slice(nameStart, nameStart + nameLen);
    const entryName = new TextDecoder().decode(nameBytes);
    const dataStart = nameStart + nameLen + extraLen;
    const dataEnd = compSize > 0 ? dataStart + compSize : dataStart;

    if (entryName === 'word/document.xml' && compSize > 0 && dataEnd <= bytes.length) {
      const payload = bytes.slice(dataStart, dataEnd);
      let xmlStr = '';

      if (method === 0) {
        xmlStr = new TextDecoder('utf-8').decode(payload);
      } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw');
        const stream = new Blob([payload]).stream().pipeThrough(ds);
        xmlStr = await new Response(stream).text();
      }

      if (xmlStr) {
        const withBreaks = xmlStr
          .replace(/<\/w:p>/g, '\n')
          .replace(/<w:br\b[^>]*\/>/g, '\n');
        const stripped = withBreaks.replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ');
        return stripped
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .join('\n');
      }
    }

    if (compSize === 0) break;
    offset = dataEnd;
  }

  return '';
}

export async function generateQuickPreview(file: File): Promise<{
  previewUrls: string[];
  pageCount: number;
}> {
  const kind = detectCaptureFileKind(file);
  if (kind === 'image') {
    const url = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
    return { previewUrls: url ? [url] : [], pageCount: 1 };
  }

  if (kind === 'pdf') {
    try {
      const [pdfjsLib, buffer] = await Promise.all([loadPdfJs(), file.arrayBuffer()]);
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.2 });
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        return { previewUrls: [canvas.toDataURL('image/png')], pageCount: pdf.numPages };
      }
      return { previewUrls: [], pageCount: pdf.numPages };
    } catch {
      return { previewUrls: [], pageCount: 1 };
    }
  }

  return { previewUrls: [], pageCount: 1 };
}

export async function extractNoticeDocumentText(
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<ExtractionResult> {
  const kind = detectCaptureFileKind(file);

  if (kind === 'text') {
    onProgress?.({ progress: 35, status: 'Reading text document...' });
    const text = (await file.text()).trim();
    onProgress?.({ progress: 95, status: 'Text loaded cleanly.' });
    return {
      text,
      previewUrls: [],
      pageCount: 1,
      method: 'text-read',
      warning: text ? undefined : 'The uploaded text file is empty.',
    };
  }

  if (kind === 'docx') {
    onProgress?.({ progress: 35, status: 'Extracting text from DOCX document...' });
    try {
      const text = await extractDocxText(file);
      onProgress?.({ progress: 95, status: 'DOCX text extracted.' });
      return {
        text,
        previewUrls: [],
        pageCount: 1,
        method: 'docx-xml',
        warning: text
          ? undefined
          : 'Could not parse text from this DOCX file automatically. Try exporting as PDF or pasting notice text.',
      };
    } catch {
      return {
        text: '',
        previewUrls: [],
        pageCount: 1,
        method: 'docx-xml',
        warning: 'Could not read DOCX archive directly. Please convert to PDF or paste text manually.',
      };
    }
  }

  if (kind === 'pdf') {
    return renderPdfPagesAndExtractText(file, onProgress);
  }

  if (kind === 'image') {
    onProgress?.({ progress: 12, status: 'Preparing image for OCR...' });
    const quick = await generateQuickPreview(file);
    const text = await runImageOcrOnSource(file, onProgress, 18, 94);
    return {
      text,
      previewUrls: quick.previewUrls,
      pageCount: 1,
      method: 'image-ocr',
      warning: text
        ? undefined
        : 'OCR detected minimal text on this image. You can edit the extracted notice text manually before analyzing.',
    };
  }

  return {
    text: '',
    previewUrls: [],
    pageCount: 1,
    method: 'manual',
    warning: 'Unsupported file type.',
  };
}
