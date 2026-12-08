import type { NoticeDocument } from '@/types';
import { getStoredItem, setStoredItem } from '@/utils/storage';
import { apiClient, unwrapApiResponse } from './apiClient';
import { cachedFetch, invalidateCachePrefix } from './requestCache';

const DELETED_DOCS_STORAGE_PREFIX = 'notice2action_deleted_docs_';

interface DeletedDocsRecord {
  ids: number[];
  titles: string[];
}

function getDeletedDocsKey(userId: number): string {
  return `${DELETED_DOCS_STORAGE_PREFIX}${userId}`;
}

function getDeletedDocsRecord(userId: number): DeletedDocsRecord {
  if (!userId || userId <= 0) return { ids: [], titles: [] };
  const record = getStoredItem<DeletedDocsRecord>(getDeletedDocsKey(userId), { ids: [], titles: [] });
  return {
    ids: Array.isArray(record?.ids) ? record.ids : [],
    titles: Array.isArray(record?.titles) ? record.titles : [],
  };
}

function markDocumentDeleted(userId: number, params: { document_id?: number; document_title?: string }): void {
  if (!userId || userId <= 0) return;
  const current = getDeletedDocsRecord(userId);
  const nextIds = new Set(current.ids);
  const nextTitles = new Set(current.titles);
  if (params.document_id && params.document_id > 0) {
    nextIds.add(params.document_id);
  }
  const normalizedTitle = params.document_title?.trim().toLowerCase();
  if (normalizedTitle) {
    nextTitles.add(normalizedTitle);
  }
  setStoredItem(getDeletedDocsKey(userId), {
    ids: Array.from(nextIds),
    titles: Array.from(nextTitles),
  });
}

function unmarkDocumentDeleted(userId: number, documentTitle: string): void {
  if (!userId || userId <= 0) return;
  const normalizedTitle = documentTitle.trim().toLowerCase();
  if (!normalizedTitle) return;
  const deleted = getDeletedDocsRecord(userId);
  if (deleted.ids.length === 0 && deleted.titles.length === 0) return;
  const filteredTitles = deleted.titles.filter((t) => t !== normalizedTitle);
  if (filteredTitles.length !== deleted.titles.length) {
    setStoredItem(getDeletedDocsKey(userId), {
      ids: deleted.ids,
      titles: filteredTitles,
    });
  }
}

export function isDocumentDeleted(
  userId: number,
  params: { document_id?: number; document_title?: string }
): boolean {
  if (!userId || userId <= 0) return false;
  const record = getDeletedDocsRecord(userId);
  if (params.document_id && params.document_id > 0 && record.ids.includes(params.document_id)) {
    return true;
  }
  const normalizedTitle = params.document_title?.trim().toLowerCase();
  return Boolean(normalizedTitle && record.titles.includes(normalizedTitle));
}

export interface SaveDocumentActionPayload {
  id: string;
  title: string;
  description: string;
  dateTime: string;
  priorityText: string;
}

export interface SaveDocumentPayload {
  user_id: number;
  document_title: string;
  category: string;
  simple_explanation: string;
  key_summary: string;
  primary_deadline: string;
  days_remaining: string;
  issuing_authority: string;
  raw_ocr_text: string;
  actions: SaveDocumentActionPayload[];
  file_path?: string;
  is_locked: boolean;
  expiry_date?: string;
}

interface SaveDocumentResponse {
  success: boolean;
  message: string;
  document_id: number;
}

interface FetchDocumentsResponse {
  success: boolean;
  count: number;
  documents: NoticeDocument[];
}

interface DeleteDocumentResponse {
  success: boolean;
  message: string;
}

export const documentService = {
  /**
   * POST /documents/save_document.php
   */
  async saveDocument(payload: SaveDocumentPayload): Promise<number> {
    unmarkDocumentDeleted(payload.user_id, payload.document_title);
    const res = await unwrapApiResponse<SaveDocumentResponse>(
      apiClient.post('documents/save_document.php', payload)
    );
    invalidateCachePrefix(`docs:user:${payload.user_id}`);
    return res.document_id;
  },

  /**
   * GET /documents/fetch_documents.php?user_id={userId}
   */
  async fetchDocuments(userId: number, forceRefresh = false): Promise<NoticeDocument[]> {
    const rawDocs = await cachedFetch(
      `docs:user:${userId}`,
      async () => {
        const res = await unwrapApiResponse<FetchDocumentsResponse>(
          apiClient.get('documents/fetch_documents.php', { params: { user_id: userId } })
        );
        return Array.isArray(res.documents) ? res.documents : [];
      },
      { forceRefresh }
    );

    const deleted = getDeletedDocsRecord(userId);
    if (deleted.ids.length === 0 && deleted.titles.length === 0) {
      return rawDocs;
    }

    const deletedIdSet = new Set(deleted.ids);
    const deletedTitleSet = new Set(deleted.titles);
    return rawDocs.filter((doc) => {
      if (doc.id && deletedIdSet.has(doc.id)) return false;
      const normalized = doc.document_title?.trim().toLowerCase();
      if (normalized && deletedTitleSet.has(normalized)) return false;
      return true;
    });
  },

  /**
   * POST /documents/delete_document.php
   */
  async deleteDocument(params: {
    document_id?: number;
    user_id?: number;
    document_title?: string;
  }): Promise<string> {
    if (params.user_id && params.user_id > 0) {
      markDocumentDeleted(params.user_id, {
        document_id: params.document_id,
        document_title: params.document_title,
      });
    }

    const requestBody =
      params.document_id && params.document_id > 0
        ? { document_id: params.document_id }
        : { user_id: params.user_id ?? 0, document_title: params.document_title ?? '' };

    const res = await unwrapApiResponse<DeleteDocumentResponse>(
      apiClient.post('documents/delete_document.php', requestBody)
    );
    invalidateCachePrefix('docs:user:');
    invalidateCachePrefix('tasks:user:');
    return res.message;
  },
};
