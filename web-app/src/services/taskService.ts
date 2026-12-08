import type { ActionTask } from '@/types';
import { getStoredItem, setStoredItem } from '@/utils/storage';
import { apiClient, unwrapApiResponse } from './apiClient';
import { isDocumentDeleted } from './documentService';
import { cachedFetch, invalidateCachePrefix } from './requestCache';

const DELETED_TASKS_STORAGE_PREFIX = 'notice2action_deleted_tasks_';

function getDeletedTaskIds(userId?: number): string[] {
  const userIds = userId && userId > 0 ? getStoredItem<string[]>(`${DELETED_TASKS_STORAGE_PREFIX}${userId}`, []) : [];
  const globalIds = getStoredItem<string[]>(`${DELETED_TASKS_STORAGE_PREFIX}any`, []);
  return Array.from(new Set([...(Array.isArray(userIds) ? userIds : []), ...(Array.isArray(globalIds) ? globalIds : [])]));
}

function markTaskDeleted(taskId: string, userId?: number): void {
  const cleanId = taskId.trim();
  if (!cleanId) return;
  const key = userId && userId > 0 ? `${DELETED_TASKS_STORAGE_PREFIX}${userId}` : `${DELETED_TASKS_STORAGE_PREFIX}any`;
  const existing = getStoredItem<string[]>(key, []);
  if (!existing.includes(cleanId)) {
    setStoredItem(key, [...existing, cleanId]);
  }
}

export interface SaveTaskPayload {
  id: string;
  user_id: number;
  document_id?: number | null;
  title: string;
  description: string;
  dateTime: string;
  priority: string;
  status: 'pending' | 'in_progress' | 'completed' | string;
  category: string;
  checklist: string[];
}

interface SaveTaskResponse {
  success: boolean;
  message: string;
  task_id: string;
}

interface FetchTasksResponse {
  success: boolean;
  count: number;
  tasks: ActionTask[];
}

interface BasicResponse {
  success: boolean;
  message: string;
}

export const taskService = {
  /**
   * POST /tasks/save_task.php
   */
  async saveTask(payload: SaveTaskPayload): Promise<string> {
    const res = await unwrapApiResponse<SaveTaskResponse>(
      apiClient.post('tasks/save_task.php', payload)
    );
    invalidateCachePrefix(`tasks:user:${payload.user_id}`);
    return res.task_id;
  },

  /**
   * GET /tasks/fetch_tasks.php?user_id={userId}
   */
  async fetchTasks(userId: number, forceRefresh = false): Promise<ActionTask[]> {
    const rawTasks = await cachedFetch(
      `tasks:user:${userId}`,
      async () => {
        const res = await unwrapApiResponse<FetchTasksResponse>(
          apiClient.get('tasks/fetch_tasks.php', { params: { user_id: userId } })
        );
        return Array.isArray(res.tasks) ? res.tasks : [];
      },
      { forceRefresh }
    );

    const deletedSet = new Set(getDeletedTaskIds(userId));
    return rawTasks.filter((t) => {
      if (deletedSet.has(t.id)) return false;
      if (t.documentTitle && isDocumentDeleted(userId, { document_title: t.documentTitle })) {
        return false;
      }
      return true;
    });
  },

  /**
   * POST /tasks/update_task_status.php
   */
  async updateTaskStatus(taskId: string, status: 'pending' | 'in_progress' | 'completed' | string): Promise<string> {
    const res = await unwrapApiResponse<BasicResponse>(
      apiClient.post('tasks/update_task_status.php', {
        task_id: taskId,
        status,
      })
    );
    invalidateCachePrefix('tasks:user:');
    return res.message;
  },

  /**
   * POST /tasks/delete_task.php
   */
  async deleteTask(taskId: string, userId?: number): Promise<string> {
    markTaskDeleted(taskId, userId);
    const res = await unwrapApiResponse<BasicResponse>(
      apiClient.post('tasks/delete_task.php', { task_id: taskId })
    );
    invalidateCachePrefix('tasks:user:');
    return res.message;
  },
};
