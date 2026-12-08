import type { ReminderItem } from '@/types';
import { apiClient, unwrapApiResponse } from './apiClient';

interface SyncRemindersResponse {
  success: boolean;
  message: string;
}

export const reminderService = {
  /**
   * POST /reminders/sync_reminders.php
   * Upserts the user's reminders into the MySQL `reminders` table.
   * Note: Backend does not expose fetch/delete reminder endpoints; client caches locally and syncs status.
   */
  async syncReminders(userId: number, reminders: ReminderItem[]): Promise<string> {
    const payloadReminders = reminders.map((r) => ({
      id: r.id,
      taskId: r.taskId,
      title: r.title,
      scheduledTime: r.scheduledTime,
      deadline: r.deadline,
      status: r.status,
      timingPreset: r.timingPreset,
      sourceDocument: r.sourceDocument,
    }));

    const res = await unwrapApiResponse<SyncRemindersResponse>(
      apiClient.post('reminders/sync_reminders.php', {
        user_id: userId,
        reminders: payloadReminders,
      })
    );
    return res.message;
  },
};
