import { createContext, useContext } from 'react';
import type { User, UserWorkspaceRole } from '@/types';

export interface AppContextValue {
  user: User | null;
  workspaceRole: UserWorkspaceRole;
  isAdmin: boolean;
  isRestoringSession: boolean;
  lastEmail: string;
  hasCompletedOnboarding: boolean;
  isDocLocked: boolean;
  setUser: (user: User | null) => void;
  refreshProfile: () => Promise<User | null>;
  setOnboardingCompleted: (completed?: boolean) => void;
  setDocLocked: (locked: boolean) => void;
  clearSession: (keepLastEmail?: boolean) => void;
}

export const AppContext = createContext<AppContextValue | undefined>(undefined);

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within an AppProvider');
  }
  return ctx;
}
