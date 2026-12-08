import { useAppStore } from '@/store';

/**
 * Convenience hook for accessing authentication session, role, and profile state.
 */
export function useAuth() {
  const store = useAppStore();
  return {
    ...store,
    isAuthenticated: Boolean(store.user),
  };
}
