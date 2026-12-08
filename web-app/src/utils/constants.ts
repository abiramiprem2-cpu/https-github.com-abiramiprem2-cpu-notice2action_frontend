const rawBackendUrl = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost/notice2action_backend'
).replace(/\/+$/, '');

const useProxy =
  import.meta.env.DEV &&
  (import.meta.env.VITE_USE_API_PROXY ?? 'true').toLowerCase() === 'true';

const proxyPrefix = (import.meta.env.VITE_API_PROXY_PREFIX || '/api').replace(/\/+$/, '');

export const APP_CONFIG = {
  appName: import.meta.env.VITE_APP_NAME || 'Notice2Action',
  /** Direct PHP backend URL configured via environment variable */
  backendBaseUrl: rawBackendUrl,
  /** Active Axios baseURL (uses Vite dev proxy in development when enabled, direct URL in production) */
  apiBaseUrl: useProxy ? proxyPrefix : rawBackendUrl,
  useProxy,
  proxyPrefix,
} as const;

export const STORAGE_KEYS = {
  USER_SESSION: 'notice2action_user_session',
  LAST_EMAIL: 'notice2action_last_email',
  ONBOARDING_COMPLETED: 'notice2action_onboarding_completed',
  DOC_LOCK_ENABLED: 'notice2action_doc_lock_enabled',
  THEME_PREFERENCE: 'notice2action_theme',
  LANGUAGE_PREFERENCE: 'notice2action_language',
  REMINDERS_PREFIX: 'notice2action_reminders_',
  REMINDER_SETTINGS: 'notice2action_reminder_settings',
} as const;
