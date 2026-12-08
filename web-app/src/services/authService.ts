import type { User } from '@/types';
import { apiClient, unwrapApiResponse } from './apiClient';
import { clearApiCache } from './requestCache';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  role?: string;
}

export interface ResetPasswordPayload {
  email: string;
  password: string;
}

interface AuthUserResponse {
  success: boolean;
  message: string;
  user: User;
}

interface BasicSuccessResponse {
  success: boolean;
  message: string;
}

function normalizeUser(raw: User): User {
  const trimmedName = (raw.name || '').trim();
  const fallbackName = raw.email
    ? raw.email.split('@')[0].replace(/^\w/, (c) => c.toUpperCase())
    : 'User';

  return {
    ...raw,
    id: Number(raw.id),
    name: trimmedName || fallbackName,
    role: raw.role ?? '',
  };
}

export const authService = {
  /**
   * POST /auth/login.php
   */
  async login(payload: LoginPayload): Promise<User> {
    clearApiCache();
    const res = await unwrapApiResponse<AuthUserResponse>(
      apiClient.post('auth/login.php', {
        email: payload.email.trim(),
        password: payload.password,
      })
    );
    return normalizeUser(res.user);
  },

  /**
   * POST /auth/signup.php
   */
  async signup(payload: SignupPayload): Promise<User> {
    clearApiCache();
    const res = await unwrapApiResponse<AuthUserResponse>(
      apiClient.post('auth/signup.php', {
        name: payload.name.trim(),
        email: payload.email.trim(),
        password: payload.password,
        role: (payload.role ?? '').trim(),
      })
    );
    return normalizeUser(res.user);
  },

  /**
   * POST /auth/reset_password.php
   */
  async resetPassword(payload: ResetPasswordPayload): Promise<string> {
    const res = await unwrapApiResponse<BasicSuccessResponse>(
      apiClient.post('auth/reset_password.php', {
        email: payload.email.trim(),
        password: payload.password,
      })
    );
    return res.message;
  },

  /**
   * POST /auth/delete_account.php
   */
  async deleteAccount(userId: number): Promise<string> {
    const res = await unwrapApiResponse<BasicSuccessResponse>(
      apiClient.post('auth/delete_account.php', { user_id: userId })
    );
    clearApiCache();
    return res.message;
  },
};
