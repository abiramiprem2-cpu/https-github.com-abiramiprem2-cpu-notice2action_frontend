import { apiClient, unwrapApiResponse } from './apiClient';
import { invalidateCachePrefix } from './requestCache';

export const MULTI_DOC_TYPES = [
  'Medical',
  'Bank',
  'Insurance',
  'Education',
  'Legal',
  'Notices',
] as const;

export type MultiDocType = (typeof MULTI_DOC_TYPES)[number];

export interface ClassificationCandidate {
  doc_type: string;
  confidence: number;
}

export interface ClassificationResponse {
  success: boolean;
  doc_type: string;
  confidence: number;
  needs_confirmation: boolean;
  is_sensitive: boolean;
  candidates: ClassificationCandidate[];
  matched_keywords?: string[];
  recommended_module?: string;
}

export interface EvidenceSnippet {
  line_number: number;
  quote: string;
}

export interface MultiDocAction {
  title: string;
  description: string;
  date_time: string;
  priority: string;
  category: string;
  quote?: string;
}

export interface MultiDocAnalysisResponse {
  success: boolean;
  engine?: string;
  document_title: string;
  doc_type: string;
  confidence: number;
  needs_confirmation: boolean;
  is_sensitive: boolean;
  primary_deadline: string;
  summary: string;
  structured_insights: Record<string, unknown>;
  actions: MultiDocAction[];
  evidence_snippets: EvidenceSnippet[];
  ocr_quality?: {
    is_low_quality: boolean;
    warning: string;
  };
  insight_id?: number;
}

export interface AskDocumentResponse {
  success: boolean;
  answer: string;
  evidence: EvidenceSnippet[];
  confidence: 'high' | 'medium' | 'low' | string;
  is_missing_or_uncertain: boolean;
}

export interface UploadDocumentResponse {
  success: boolean;
  message?: string;
  document_id: number;
  insight_id: number;
  document_title: string;
  file_path: string;
  ocr_engine: string;
  extracted_text: string;
  classification?: ClassificationResponse;
}

export interface CompareDocumentsResponse {
  success: boolean;
  doc_a_title: string;
  doc_b_title: string;
  dates_a: string[];
  dates_b: string[];
  amounts_a: string[];
  amounts_b: string[];
  added_or_changed_in_b: string[];
  removed_or_only_in_a: string[];
  unchanged_highlights: string[];
  summary: string;
}

export interface DocumentAnalyticsResponse {
  success: boolean;
  user_id: number;
  total_documents: number;
  sensitive_or_locked_documents: number;
  total_tasks: number;
  completed_tasks: number;
  completion_rate: number;
  documents_by_category: Array<{ category: string; count: number }>;
  recent_insights: Array<{
    id: number;
    document_id: number | null;
    doc_type: string;
    confidence: number;
    is_sensitive: boolean;
    created_at: string;
  }>;
}

export const multiDocService = {
  async uploadDocumentAndOcr(
    userId: number,
    file: File,
    fallbackOcrText = '',
    titleOverride = ''
  ): Promise<UploadDocumentResponse> {
    const formData = new FormData();
    formData.append('user_id', String(userId));
    formData.append('document_title', titleOverride || file.name.replace(/\.[^/.]+$/, ''));
    if (fallbackOcrText.trim()) {
      formData.append('raw_ocr_text', fallbackOcrText.trim());
    }
    formData.append('file', file);

    const res = await unwrapApiResponse<UploadDocumentResponse>(
      apiClient.post('documents/upload_document.php', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
    invalidateCachePrefix(`documents:user:${userId}`);
    return res;
  },

  async classifyDocument(title: string, text: string): Promise<ClassificationResponse> {
    return unwrapApiResponse<ClassificationResponse>(
      apiClient.post('ai/classify_document.php', {
        document_title: title,
        document_text: text.slice(0, 25000),
      })
    );
  },

  async analyzeDocument(payload: {
    userId: number;
    documentId?: number;
    title: string;
    text: string;
    docType?: string;
  }): Promise<MultiDocAnalysisResponse> {
    const res = await unwrapApiResponse<MultiDocAnalysisResponse>(
      apiClient.post('ai/analyze_document.php', {
        user_id: payload.userId,
        document_id: payload.documentId ?? 0,
        document_title: payload.title,
        document_text: payload.text.slice(0, 25000),
        doc_type: payload.docType ?? '',
      })
    );
    invalidateCachePrefix(`documents:user:${payload.userId}`);
    return res;
  },

  async askDocumentWithEvidence(
    title: string,
    text: string,
    question: string
  ): Promise<AskDocumentResponse> {
    return unwrapApiResponse<AskDocumentResponse>(
      apiClient.post('ai/ask_document.php', {
        document_title: title,
        document_text: text.slice(0, 25000),
        question,
      })
    );
  },

  async compareDocuments(payload: {
    userId?: number;
    docIdA?: number;
    docIdB?: number;
    docA?: { title: string; text: string };
    docB?: { title: string; text: string };
  }): Promise<CompareDocumentsResponse> {
    return unwrapApiResponse<CompareDocumentsResponse>(
      apiClient.post('documents/compare_documents.php', {
        user_id: payload.userId ?? 0,
        doc_id_a: payload.docIdA ?? 0,
        doc_id_b: payload.docIdB ?? 0,
        doc_a: payload.docA,
        doc_b: payload.docB,
      })
    );
  },

  async fetchAnalytics(userId: number): Promise<DocumentAnalyticsResponse> {
    return unwrapApiResponse<DocumentAnalyticsResponse>(
      apiClient.get('documents/analytics.php', {
        params: { user_id: userId },
      })
    );
  },
};
