import axios, { AxiosError, type AxiosProgressEvent, type AxiosResponse } from 'axios';
import { APP_CONFIG } from '@/utils/constants';

export class ApiError extends Error {
  statusCode: number;
  isNetworkError: boolean;
  isTimeout: boolean;
  isSessionExpired: boolean;
  rawResponse?: unknown;

  constructor(
    message: string,
    options: {
      statusCode?: number;
      isNetworkError?: boolean;
      isTimeout?: boolean;
      isSessionExpired?: boolean;
      rawResponse?: unknown;
    } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = options.statusCode ?? 500;
    this.isNetworkError = options.isNetworkError ?? false;
    this.isTimeout = options.isTimeout ?? false;
    this.isSessionExpired = options.isSessionExpired ?? false;
    this.rawResponse = options.rawResponse;
  }
}

type SessionExpiredCallback = (reason: string) => void;

let sessionExpiredHandler: SessionExpiredCallback | null = null;
let lastExpiryNoticeAt = 0;

/**
 * Registers a callback invoked when an authenticated request fails due to
 * an invalidated/expired session (e.g. HTTP 401 outside /auth/ or deleted user profile).
 */
export function setSessionExpiredHandler(handler: SessionExpiredCallback | null): void {
  sessionExpiredHandler = handler;
}

function triggerSessionExpired(reason: string): void {
  const now = Date.now();
  if (now - lastExpiryNoticeAt < 2000) return;
  lastExpiryNoticeAt = now;
  sessionExpiredHandler?.(reason);
}

/**
 * Centralized Axios HTTP client configured for the existing PHP backend.
 * Uses Vite dev proxy in development (when enabled) and VITE_API_BASE_URL in production.
 * Avoids non-CORS-safelisted custom headers to stay compatible with all PHP endpoints.
 */
export const apiClient = axios.create({
  baseURL: APP_CONFIG.apiBaseUrl,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    // Allow browser to set multipart/form-data with proper boundary automatically
    if (config.headers) {
      delete config.headers['Content-Type'];
    }
  } else if (config.data !== undefined && config.headers && !config.headers['Content-Type']) {
    config.headers['Content-Type'] = 'application/json; charset=UTF-8';
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ success?: boolean; message?: string }>) => {
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint = requestUrl.includes('auth/login') || requestUrl.includes('auth/signup') || requestUrl.includes('auth/reset_password');
    const isProfileLookup =
      requestUrl.includes('profile/profile.php') || requestUrl.includes('profile/profile_fetch.php');

    if (error.code === 'ECONNABORTED') {
      return Promise.reject(
        new ApiError('Request timed out. Please check your connection and try again.', {
          statusCode: 408,
          isTimeout: true,
        })
      );
    }

    if (!error.response) {
      return Promise.reject(
        new ApiError(
          'Unable to connect to the Notice2Action server. Please verify the PHP backend is running.',
          {
            statusCode: 0,
            isNetworkError: true,
          }
        )
      );
    }

    const status = error.response.status;
    const serverMessage =
      typeof error.response.data === 'object' && error.response.data?.message
        ? error.response.data.message
        : `Server returned HTTP ${status}`;

    const sessionInvalidated =
      (!isAuthEndpoint && status === 401) ||
      (isProfileLookup && status === 404 && serverMessage.toLowerCase().includes('user not found'));

    if (sessionInvalidated) {
      const expiryMsg = 'Your session is no longer valid. Please log in again.';
      triggerSessionExpired(expiryMsg);
      return Promise.reject(
        new ApiError(expiryMsg, {
          statusCode: status,
          isSessionExpired: true,
          rawResponse: error.response.data,
        })
      );
    }

    return Promise.reject(
      new ApiError(serverMessage, {
        statusCode: status,
        rawResponse: error.response.data,
      })
    );
  }
);

/**
 * Unwraps an Axios response and enforces PHP's `{ success: boolean }` contract.
 */
export async function unwrapApiResponse<T extends { success?: boolean; message?: string }>(
  request: Promise<AxiosResponse<T>>
): Promise<T> {
  const response = await request;
  const payload = response.data;
  if (payload && typeof payload === 'object' && payload.success === false) {
    throw new ApiError(payload.message || 'Request failed', {
      statusCode: response.status,
      rawResponse: payload,
    });
  }
  return payload;
}

/**
 * Sends a multipart/form-data POST request with optional upload progress callback.
 */
export async function postMultipart<T extends { success?: boolean; message?: string }>(
  endpoint: string,
  formData: FormData,
  onUploadProgress?: (percent: number) => void
): Promise<T> {
  return unwrapApiResponse(
    apiClient.post<T>(endpoint, formData, {
      onUploadProgress: onUploadProgress
        ? (evt: AxiosProgressEvent) => {
            if (evt.total && evt.total > 0) {
              onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          }
        : undefined,
    })
  );
}

/**
 * Resolves a backend relative image path (e.g. `uploads/profiles/...`) into a full URL.
 */
export function getFullImageUrl(imagePath?: string | null): string | null {
  if (!imagePath || imagePath.trim() === '') return null;
  if (
    imagePath.startsWith('http://') ||
    imagePath.startsWith('https://') ||
    imagePath.startsWith('data:') ||
    imagePath.startsWith('blob:')
  ) {
    return imagePath;
  }
  const cleanPath = imagePath.replace(/^\/+/, '');
  return `${APP_CONFIG.apiBaseUrl}/${cleanPath}`;
}

/**
 * Safely verifies connectivity to the existing PHP backend using a non-mutating endpoint.
 */
export async function checkBackendConnectivity(): Promise<{
  connected: boolean;
  baseUrl: string;
  message: string;
}> {
  try {
    const res = await unwrapApiResponse<{ success: boolean; count: number }>(
      apiClient.get('documents/fetch_documents.php', { params: { user_id: 0 } })
    );
    return {
      connected: Boolean(res.success),
      baseUrl: APP_CONFIG.apiBaseUrl,
      message: 'Connected to Notice2Action PHP backend',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Connection failed';
    return {
      connected: false,
      baseUrl: APP_CONFIG.apiBaseUrl,
      message,
    };
  }
}
