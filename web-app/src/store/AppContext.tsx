import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearApiCache, profileService, setSessionExpiredHandler } from '@/services';
import type { User } from '@/types';
import {
  STORAGE_KEYS,
  getStoredItem,
  removeStoredItem,
  resolveWorkspaceRole,
  setStoredItem,
} from '@/utils';
import { AppContext } from './context';
import { useToast } from './toastContext';

/**
 * Root application store provider for persistent session management,
 * profile synchronization, role resolution, and security preferences.
 */
export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(() =>
    getStoredItem<User | null>(STORAGE_KEYS.USER_SESSION, null)
  );
  const [lastEmail, setLastEmail] = useState<string>(() =>
    getStoredItem<string>(STORAGE_KEYS.LAST_EMAIL, '')
  );
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() =>
    getStoredItem<boolean>(STORAGE_KEYS.ONBOARDING_COMPLETED, false)
  );
  const [isDocLocked, setIsDocLockedState] = useState<boolean>(() =>
    getStoredItem<boolean>(STORAGE_KEYS.DOC_LOCK_ENABLED, false)
  );
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() =>
    Boolean(getStoredItem<User | null>(STORAGE_KEYS.USER_SESSION, null))
  );

  const toast = useToast();

  const setUser = useCallback((nextUser: User | null) => {
    setUserState(nextUser);
    if (nextUser) {
      setStoredItem(STORAGE_KEYS.USER_SESSION, nextUser);
      if (nextUser.email) {
        setLastEmail(nextUser.email);
        setStoredItem(STORAGE_KEYS.LAST_EMAIL, nextUser.email);
      }
      setHasCompletedOnboarding(true);
      setStoredItem(STORAGE_KEYS.ONBOARDING_COMPLETED, true);
    } else {
      removeStoredItem(STORAGE_KEYS.USER_SESSION);
    }
  }, []);

  const setOnboardingCompleted = useCallback((completed = true) => {
    setHasCompletedOnboarding(completed);
    setStoredItem(STORAGE_KEYS.ONBOARDING_COMPLETED, completed);
  }, []);

  const setDocLocked = useCallback((locked: boolean) => {
    setIsDocLockedState(locked);
    setStoredItem(STORAGE_KEYS.DOC_LOCK_ENABLED, locked);
  }, []);

  const clearSession = useCallback((keepLastEmail = true) => {
    setUserState(null);
    removeStoredItem(STORAGE_KEYS.USER_SESSION);
    clearApiCache();
    try {
      window.sessionStorage.removeItem('notice2action_unlocked_docs_session');
    } catch {
      // Ignore storage failure
    }
    if (!keepLastEmail) {
      setLastEmail('');
      removeStoredItem(STORAGE_KEYS.LAST_EMAIL);
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<User | null> => {
    const activeUser = getStoredItem<User | null>(STORAGE_KEYS.USER_SESSION, null);
    if (!activeUser?.id) return null;

    const freshProfile = await profileService.getProfile(activeUser.id, true);
    setUser(freshProfile);
    return freshProfile;
  }, [setUser]);

  // Wire global API session expiry handler
  useEffect(() => {
    setSessionExpiredHandler((reason) => {
      clearSession(true);
      toast.warning(reason, 'Session Expired');
    });
    return () => setSessionExpiredHandler(null);
  }, [clearSession, toast]);

  // Verify & refresh stored session against backend on startup (mirrors MainActivity.kt)
  useEffect(() => {
    let mounted = true;
    const saved = getStoredItem<User | null>(STORAGE_KEYS.USER_SESSION, null);
    if (!saved?.id) {
      return;
    }

    profileService
      .getProfile(saved.id)
      .then((freshUser) => {
        if (mounted) {
          setUser(freshUser);
        }
      })
      .catch(() => {
        // Network error keeps cached session offline-ready; 404/401 triggers sessionExpiredHandler
      })
      .finally(() => {
        if (mounted) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [setUser]);

  const workspaceRole = resolveWorkspaceRole(user);
  const isAdmin = workspaceRole === 'admin';

  const contextValue = useMemo(
    () => ({
      user,
      workspaceRole,
      isAdmin,
      isRestoringSession,
      lastEmail,
      hasCompletedOnboarding,
      isDocLocked,
      setUser,
      refreshProfile,
      setOnboardingCompleted,
      setDocLocked,
      clearSession,
    }),
    [
      user,
      workspaceRole,
      isAdmin,
      isRestoringSession,
      lastEmail,
      hasCompletedOnboarding,
      isDocLocked,
      setUser,
      refreshProfile,
      setOnboardingCompleted,
      setDocLocked,
      clearSession,
    ]
  );

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
}
