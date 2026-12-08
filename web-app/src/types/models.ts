export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type LanguageCode = 'en' | 'ta' | 'ml' | 'te' | 'hi' | 'kn';

export type UserWorkspaceRole = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  image_path?: string | null;
  phone?: string | null;
  address?: string | null;
  doc_pin?: string;
  created_at?: string;
  updated_at?: string;
}

export interface NoticeDocumentAction {
  id: string;
  title: string;
  description: string;
  dateTime: string;
  priorityText: string;
}

export interface ActionTask {
  id: string;
  title: string;
  description: string;
  dateTime: string;
  priority: 'High' | 'Medium' | 'Low' | 'Normal' | string;
  status: 'pending' | 'in_progress' | 'completed' | string;
  category: string;
  checklist: string[];
  documentTitle?: string;
  created_at?: string;
}

export interface NoticeDocument {
  id?: number;
  document_title: string;
  category: string;
  simple_explanation: string;
  key_summary: string;
  primary_deadline: string;
  days_remaining: string;
  issuing_authority: string;
  raw_ocr_text: string;
  actions: NoticeDocumentAction[];
  file_path?: string;
  is_locked: boolean;
  expiry_date?: string;
  created_at?: string;
}

export interface ReminderItem {
  id: string;
  taskId: string;
  userId: string;
  title: string;
  scheduledTime: string;
  deadline: string;
  initialEnabled: boolean;
  status: 'active' | 'cancelled' | 'completed' | 'deleted' | string;
  isPast: boolean;
  sourceDocument: string;
  timingPreset: string;
}

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  duration?: number;
}
