import { useCallback, useEffect, useRef, useState } from 'react';
import { documentService, profileService, taskService } from '@/services';
import { useToast } from '@/store';
import type { ActionTask, NoticeDocument } from '@/types';
import { useAuth } from './useAuth';

export interface DashboardDataState {
  documents: NoticeDocument[];
  tasks: ActionTask[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  toggleTaskStatus: (taskId: string) => Promise<void>;
}

/**
 * Loads real documents, tasks, and refreshed profile for the active user.
 */
export function useDashboardData(): DashboardDataState {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const userId = user?.id;

  const [documents, setDocuments] = useState<NoticeDocument[]>([]);
  const [tasks, setTasks] = useState<ActionTask[]>([]);
  const tasksRef = useRef<ActionTask[]>(tasks);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const [isLoading, setIsLoading] = useState<boolean>(Boolean(userId));
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(
    async (forceRefresh = false) => {
      if (!userId) return { docs: [], tasks: [], profile: null, err: null as string | null };

      try {
        const [docsRes, tasksRes, profRes] = await Promise.allSettled([
          documentService.fetchDocuments(userId, forceRefresh),
          taskService.fetchTasks(userId, forceRefresh),
          forceRefresh ? profileService.getProfile(userId, true) : Promise.resolve(null),
        ]);

        if (docsRes.status === 'rejected' && tasksRes.status === 'rejected') {
          const msg =
            docsRes.reason instanceof Error
              ? docsRes.reason.message
              : 'Unable to load workspace data from backend.';
          return { docs: null, tasks: null, profile: null, err: msg };
        }

        return {
          docs: docsRes.status === 'fulfilled' ? docsRes.value : null,
          tasks: tasksRes.status === 'fulfilled' ? tasksRes.value : null,
          profile: profRes.status === 'fulfilled' ? profRes.value : null,
          err: null as string | null,
        };
      } catch (err) {
        return {
          docs: null,
          tasks: null,
          profile: null,
          err: err instanceof Error ? err.message : 'Failed to load dashboard data.',
        };
      }
    },
    [userId]
  );

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    fetchAll(false).then((res) => {
      if (cancelled) return;
      if (res.err) {
        setError(res.err);
      } else {
        setError(null);
        if (res.docs !== null) setDocuments(res.docs);
        if (res.tasks !== null) setTasks(res.tasks);
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [userId, fetchAll]);

  const refetch = useCallback(async () => {
    if (!userId) return;
    setIsRefreshing(true);
    setError(null);
    const res = await fetchAll(true);
    if (res.err) {
      setError(res.err);
    } else {
      if (res.docs !== null) setDocuments(res.docs);
      if (res.tasks !== null) setTasks(res.tasks);
      if (res.profile !== null) setUser(res.profile);
    }
    setIsRefreshing(false);
  }, [userId, fetchAll, setUser]);

  const toggleTaskStatus = useCallback(
    async (taskId: string) => {
      const target = tasksRef.current.find((t) => t.id === taskId);
      if (!target) return;

      const isCurrentlyCompleted = target.status.toLowerCase() === 'completed';
      const nextStatus = isCurrentlyCompleted ? 'pending' : 'completed';

      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
      );

      try {
        await taskService.updateTaskStatus(taskId, nextStatus);
        toast.success(
          nextStatus === 'completed' ? 'Task marked as completed' : 'Task moved back to pending'
        );
      } catch (err) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, status: target.status } : t))
        );
        toast.error(err instanceof Error ? err.message : 'Failed to update task status');
      }
    },
    [toast]
  );

  return {
    documents,
    tasks,
    isLoading,
    isRefreshing,
    error,
    refetch,
    toggleTaskStatus,
  };
}
