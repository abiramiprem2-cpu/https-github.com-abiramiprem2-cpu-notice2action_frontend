import { getStoredItem, setStoredItem } from './storage';

export interface NoticeQaMessage {
  id: string;
  question: string;
  answer: string;
  source: 'gemini_ai' | 'notice_intelligence_engine' | 'general_assistant' | 'offline_fallback' | string;
  createdAt: string;
}

const CHAT_HISTORY_PREFIX = 'notice2action_ai_chat_';

function makeChatKey(userId: number, documentTitle: string): string {
  const safeTitle = (documentTitle || 'general').trim().toLowerCase().slice(0, 64);
  return `${CHAT_HISTORY_PREFIX}${userId || 'guest'}_${safeTitle}`;
}

export function getNoticeChatHistory(userId: number, documentTitle: string): NoticeQaMessage[] {
  const key = makeChatKey(userId, documentTitle);
  const stored = getStoredItem<NoticeQaMessage[]>(key, []);
  return Array.isArray(stored) ? stored : [];
}

export function saveNoticeChatHistory(
  userId: number,
  documentTitle: string,
  messages: NoticeQaMessage[]
): void {
  const key = makeChatKey(userId, documentTitle);
  setStoredItem(key, messages.slice(0, 30));
}

export function clearNoticeChatHistory(userId: number, documentTitle: string): void {
  const key = makeChatKey(userId, documentTitle);
  setStoredItem(key, []);
}
