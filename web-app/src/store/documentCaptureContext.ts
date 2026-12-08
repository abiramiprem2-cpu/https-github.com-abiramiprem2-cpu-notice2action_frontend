import { createContext, useContext } from 'react';
import type {
  CaptureFileKind,
  ExtractionResult,
  NoticeAnalysisDraft,
  SynthesizedActionDraft,
} from '@/utils';

export interface DocumentCaptureState {
  file: File | null;
  fileName: string;
  fileSizeText: string;
  fileKind: CaptureFileKind;
  previewUrls: string[];
  pageCount: number;
  rawText: string;
  extractionMethod: ExtractionResult['method'] | null;
  extractionWarning: string | null;
  isAnalyzing: boolean;
  analysisProgress: number;
  analysisStatus: string;
  analysisError: string | null;
  analysisDraft: NoticeAnalysisDraft | null;
  isSaving: boolean;
  saveError: string | null;
  savedDocumentId: number | null;
  savedActions: SynthesizedActionDraft[];
}

export interface DocumentCaptureContextValue extends DocumentCaptureState {
  hasSession: boolean;
  setFileCapture: (
    file: File,
    meta?: { previewUrls?: string[]; pageCount?: number }
  ) => void;
  setManualTextCapture: (title: string, rawText: string) => void;
  runAnalysis: (force?: boolean) => Promise<NoticeAnalysisDraft | null>;
  reanalyzeWithText: (updatedRawText: string) => void;
  updateDraftFields: (
    patch: Partial<
      Pick<
        NoticeAnalysisDraft,
        'documentTitle' | 'category' | 'primaryDeadline' | 'issuingAuthority' | 'isLocked'
      >
    >
  ) => void;
  toggleActionConfirmed: (actionId: string) => void;
  updateActionItem: (
    actionId: string,
    patch: Partial<Pick<SynthesizedActionDraft, 'title' | 'description' | 'dateTime' | 'priorityText'>>
  ) => void;
  addCustomAction: (input: {
    title: string;
    description: string;
    dateTime: string;
    priorityText: 'High' | 'Medium' | 'Normal';
  }) => void;
  removeActionItem: (actionId: string) => void;
  confirmAndSave: (userId: number) => Promise<{
    documentId: number;
    savedCount: number;
  }>;
  resetCapture: () => void;
}

export const DocumentCaptureContext = createContext<DocumentCaptureContextValue | undefined>(
  undefined
);

export function useDocumentCapture(): DocumentCaptureContextValue {
  const ctx = useContext(DocumentCaptureContext);
  if (!ctx) {
    throw new Error('useDocumentCapture must be used within a DocumentCaptureProvider');
  }
  return ctx;
}
