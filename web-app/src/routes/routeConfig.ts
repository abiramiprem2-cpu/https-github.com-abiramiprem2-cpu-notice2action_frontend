import type { UserWorkspaceRole } from '@/types';

export const ROUTES = {
  ROOT: '/',
  ONBOARDING: '/onboarding',
  LOGIN: '/login',
  SIGNUP: '/signup',
  FORGOT_PASSWORD: '/forgot-password',
  DASHBOARD: '/dashboard',
  SCAN: '/scan',
  UPLOAD: '/upload',
  PREVIEW: '/preview',
  NOTICE_ANALYSIS: '/notice-analysis',
  REVIEW_ACTIONS: '/review-actions',
  UPCOMING_ACTIONS: '/upcoming-actions',
  DOCUMENTS: '/documents',
  MULTI_DOC_HUB: '/multi-doc-hub',
  DOC_INSIGHTS: '/doc-insights',
  DOCUMENT_DETAILS: '/documents/:id',
  SHARE_NOTICE: '/documents/:id/share',
  TASKS: '/tasks',
  TASK_NEW: '/tasks/new',
  TASK_DETAILS: '/tasks/:id',
  TASK_EDIT: '/tasks/:id/edit',
  REMINDERS: '/reminders',
  REMINDER_SETTINGS: '/reminders/settings',
  CALENDAR: '/calendar',
  AI_ASSISTANT: '/ai-assistant',
  PROFILE: '/profile',
  SETTINGS: '/settings',
  LANGUAGE: '/settings/language',
  HELP: '/help',
  DESIGN_SYSTEM: '/design-system',
} as const;

export type NavIconKey =
  | 'dashboard'
  | 'scan'
  | 'upload'
  | 'documents'
  | 'tasks'
  | 'reminders'
  | 'calendar'
  | 'ai'
  | 'profile'
  | 'settings'
  | 'language'
  | 'help'
  | 'palette'
  | 'charts';

export interface NavItemConfig {
  label: string;
  to: string;
  icon: NavIconKey;
  roles?: UserWorkspaceRole[];
  badge?: string;
}

export interface NavGroupConfig {
  title: string;
  items: NavItemConfig[];
}

export const SIDEBAR_NAV_GROUPS: NavGroupConfig[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Dashboard', to: ROUTES.DASHBOARD, icon: 'dashboard' },
      { label: 'Scan Notice', to: ROUTES.SCAN, icon: 'scan' },
      { label: 'Upload Document', to: ROUTES.UPLOAD, icon: 'upload' },
      { label: 'Smart Multi-Doc AI', to: ROUTES.MULTI_DOC_HUB, icon: 'ai' },
      { label: 'Charts & Compare', to: ROUTES.DOC_INSIGHTS, icon: 'charts' },
      { label: 'My Documents', to: ROUTES.DOCUMENTS, icon: 'documents' },
      { label: 'My Tasks', to: ROUTES.TASKS, icon: 'tasks' },
      { label: 'Reminders', to: ROUTES.REMINDERS, icon: 'reminders' },
      { label: 'Calendar', to: ROUTES.CALENDAR, icon: 'calendar' },
      { label: 'AI Assistant', to: ROUTES.AI_ASSISTANT, icon: 'ai' },
    ],
  },
  {
    title: 'Account & System',
    items: [
      { label: 'Profile', to: ROUTES.PROFILE, icon: 'profile' },
      { label: 'Settings & Privacy', to: ROUTES.SETTINGS, icon: 'settings' },
      { label: 'Language', to: ROUTES.LANGUAGE, icon: 'language' },
      { label: 'Help & Support', to: ROUTES.HELP, icon: 'help' },
      { label: 'Design System', to: ROUTES.DESIGN_SYSTEM, icon: 'palette' },
    ],
  },
];

export const MOBILE_BOTTOM_TABS: NavItemConfig[] = [
  { label: 'Home', to: ROUTES.DASHBOARD, icon: 'dashboard' },
  { label: 'Docs', to: ROUTES.DOCUMENTS, icon: 'documents' },
  { label: 'Tasks', to: ROUTES.TASKS, icon: 'tasks' },
  { label: 'Alerts', to: ROUTES.REMINDERS, icon: 'reminders' },
  { label: 'Profile', to: ROUTES.PROFILE, icon: 'profile' },
];

export const ROUTE_TITLES: Record<string, string> = {
  [ROUTES.DASHBOARD]: 'Dashboard',
  [ROUTES.SCAN]: 'Scan Document',
  [ROUTES.UPLOAD]: 'Upload Document',
  [ROUTES.PREVIEW]: 'Document Preview',
  [ROUTES.NOTICE_ANALYSIS]: 'Notice Analysis',
  [ROUTES.REVIEW_ACTIONS]: 'Review Suggested Actions',
  [ROUTES.UPCOMING_ACTIONS]: 'Upcoming Actions',
  [ROUTES.DOCUMENTS]: 'My Documents',
  [ROUTES.MULTI_DOC_HUB]: 'Smart Multi-Doc AI Hub',
  [ROUTES.DOC_INSIGHTS]: 'Document Charts & Compare',
  [ROUTES.TASKS]: 'My Tasks',
  [ROUTES.TASK_NEW]: 'Create Task',
  [ROUTES.REMINDERS]: 'Reminders',
  [ROUTES.REMINDER_SETTINGS]: 'Reminder Settings',
  [ROUTES.CALENDAR]: 'Calendar',
  [ROUTES.AI_ASSISTANT]: 'AI Notice Assistant',
  [ROUTES.PROFILE]: 'My Profile',
  [ROUTES.SETTINGS]: 'Settings & Privacy',
  [ROUTES.LANGUAGE]: 'Language Settings',
  [ROUTES.HELP]: 'Help & Support',
  [ROUTES.DESIGN_SYSTEM]: 'Design System',
};

export function resolveRouteTitle(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (/^\/documents\/[^/]+\/share$/.test(pathname)) return 'Share Notice';
  if (/^\/documents\/[^/]+$/.test(pathname)) return 'Document Details';
  if (/^\/tasks\/[^/]+\/edit$/.test(pathname)) return 'Edit Task';
  if (/^\/tasks\/[^/]+$/.test(pathname)) return 'Task Details';
  return 'Workspace';
}
