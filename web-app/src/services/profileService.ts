import type { User } from '@/types';
import { apiClient, postMultipart, unwrapApiResponse } from './apiClient';
import { cachedFetch, invalidateCachePrefix } from './requestCache';

interface ProfileGetResponse {
  success: boolean;
  message: string;
  user: User;
}

interface ProfilePostResponse {
  success: boolean;
  message: string;
  profile: User;
}

interface ProfileAddResponse {
  success: boolean;
  message: string;
  profile: {
    user_id: number;
    image_path: string | null;
    role: string;
    phone: string | null;
    address: string | null;
  };
}

export interface AddProfilePayload {
  user_id: number;
  role: string;
  phone?: string | null;
  address?: string | null;
  imageFile?: File | null;
}

export interface EditProfilePayload {
  user_id: number;
  name?: string;
  email?: string;
  role?: string;
  phone?: string | null;
  address?: string | null;
  image_base64?: string | null;
  imageFile?: File | null;
}

export interface SendDocOtpResponse {
  success: boolean;
  message: string;
  phone: string;
  clean_phone: string;
  otp: string;
  sms_delivered: boolean;
  sms_gateway: string;
  sms_details: string;
  expires_in_minutes: number;
}

export interface VerifyDocOtpResponse {
  success: boolean;
  verified: boolean;
  message: string;
}

interface BasicResponse {
  success: boolean;
  message: string;
}

export const profileService = {
  /**
   * GET /profile/profile.php?user_id={userId}
   */
  async getProfile(userId: number, forceRefresh = false): Promise<User> {
    return cachedFetch(
      `profile:user:${userId}`,
      async () => {
        const res = await unwrapApiResponse<ProfileGetResponse>(
          apiClient.get('profile/profile.php', { params: { user_id: userId } })
        );
        return res.user;
      },
      { forceRefresh }
    );
  },

  /**
   * POST /profile/profile_fetch.php
   */
  async fetchProfile(userId: number): Promise<User> {
    const res = await unwrapApiResponse<ProfilePostResponse>(
      apiClient.post('profile/profile_fetch.php', { user_id: userId })
    );
    return res.profile;
  },

  /**
   * POST /profile/profile_add.php (JSON or Multipart FormData with `image`)
   */
  async addProfile(
    payload: AddProfilePayload,
    onUploadProgress?: (percent: number) => void
  ): Promise<ProfileAddResponse['profile']> {
    if (payload.imageFile) {
      const formData = new FormData();
      formData.append('user_id', String(payload.user_id));
      formData.append('role', payload.role.trim());
      if (payload.phone != null) formData.append('phone', payload.phone.trim());
      if (payload.address != null) formData.append('address', payload.address.trim());
      formData.append('image', payload.imageFile);

      const res = await postMultipart<ProfileAddResponse>(
        'profile/profile_add.php',
        formData,
        onUploadProgress
      );
      invalidateCachePrefix(`profile:user:${payload.user_id}`);
      return res.profile;
    }

    const res = await unwrapApiResponse<ProfileAddResponse>(
      apiClient.post('profile/profile_add.php', {
        user_id: payload.user_id,
        role: payload.role.trim(),
        phone: payload.phone?.trim() ?? null,
        address: payload.address?.trim() ?? null,
      })
    );
    invalidateCachePrefix(`profile:user:${payload.user_id}`);
    return res.profile;
  },

  /**
   * POST /profile/profile_edit.php (JSON with optional `image_base64` OR Multipart `image` file)
   */
  async editProfile(
    payload: EditProfilePayload,
    onUploadProgress?: (percent: number) => void
  ): Promise<User> {
    if (payload.imageFile) {
      const formData = new FormData();
      formData.append('user_id', String(payload.user_id));
      if (payload.name !== undefined) formData.append('name', payload.name.trim());
      if (payload.email !== undefined) formData.append('email', payload.email.trim());
      if (payload.role !== undefined) formData.append('role', payload.role.trim());
      if (payload.phone !== undefined && payload.phone !== null) {
        formData.append('phone', payload.phone.trim());
      }
      if (payload.address !== undefined && payload.address !== null) {
        formData.append('address', payload.address.trim());
      }
      formData.append('image', payload.imageFile);

      const res = await postMultipart<ProfilePostResponse>(
        'profile/profile_edit.php',
        formData,
        onUploadProgress
      );
      invalidateCachePrefix(`profile:user:${payload.user_id}`);
      return res.profile;
    }

    const body: Record<string, unknown> = {
      user_id: payload.user_id,
    };
    if (payload.name !== undefined) body.name = payload.name.trim();
    if (payload.email !== undefined) body.email = payload.email.trim();
    if (payload.role !== undefined && payload.role.trim() !== '') body.role = payload.role.trim();
    if (payload.phone !== undefined && payload.phone !== null) body.phone = payload.phone.trim();
    if (payload.address !== undefined && payload.address !== null) {
      body.address = payload.address.trim();
    }
    if (payload.image_base64) body.image_base64 = payload.image_base64;

    const res = await unwrapApiResponse<ProfilePostResponse>(
      apiClient.post('profile/profile_edit.php', body)
    );
    invalidateCachePrefix(`profile:user:${payload.user_id}`);
    return res.profile;
  },

  /**
   * POST /profile/send_doc_otp.php
   */
  async sendDocOtp(phone: string, userId?: number): Promise<SendDocOtpResponse> {
    return unwrapApiResponse<SendDocOtpResponse>(
      apiClient.post('profile/send_doc_otp.php', {
        phone: phone.trim(),
        ...(userId && userId > 0 ? { user_id: userId } : {}),
      })
    );
  },

  /**
   * POST /profile/verify_doc_otp.php
   */
  async verifyDocOtp(phone: string, otp: string, userId?: number): Promise<boolean> {
    const res = await unwrapApiResponse<VerifyDocOtpResponse>(
      apiClient.post('profile/verify_doc_otp.php', {
        phone: phone.trim(),
        otp: otp.trim(),
        ...(userId && userId > 0 ? { user_id: userId } : {}),
      })
    );
    return Boolean(res.verified || res.success);
  },

  /**
   * POST /profile/update_doc_pin.php
   */
  async updateDocPin(params: {
    document_pin: string;
    user_id?: number;
    phone?: string;
  }): Promise<string> {
    const res = await unwrapApiResponse<BasicResponse>(
      apiClient.post('profile/update_doc_pin.php', {
        document_pin: params.document_pin.trim(),
        ...(params.user_id && params.user_id > 0 ? { user_id: params.user_id } : {}),
        ...(params.phone && params.phone.trim() ? { phone: params.phone.trim() } : {}),
      })
    );
    invalidateCachePrefix('profile:user:');
    return res.message;
  },
};
