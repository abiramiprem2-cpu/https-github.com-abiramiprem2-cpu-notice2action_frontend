import { apiClient, unwrapApiResponse } from './apiClient';

export interface AskNoticePayload {
  question: string;
  document_text: string;
  document_title?: string;
  user_id?: number;
}

export interface AskNoticeResponse {
  success: boolean;
  question: string;
  answer: string;
  document_title: string;
  source: 'gemini_ai' | 'notice_intelligence_engine' | 'general_assistant' | string;
}

export const aiService = {
  /**
   * POST /ai/ask_notice.php
   */
  async askNotice(payload: AskNoticePayload): Promise<AskNoticeResponse> {
    return unwrapApiResponse<AskNoticeResponse>(
      apiClient.post('ai/ask_notice.php', {
        question: payload.question.trim(),
        document_text: payload.document_text,
        document_title: payload.document_title || 'Notice',
        user_id: payload.user_id ?? 0,
      })
    );
  },
};
