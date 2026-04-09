import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  currentOrg: any | null;
  token: string | null;
  loading: boolean;
  login: (user: User, token: string) => void;
  setOrg: (org: any) => void;
  logout: () => void;
  updateMemberships: (memberships: any[]) => void;
  updateUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      currentOrg: null,
      token: null,
      loading: false, // Set to false because hydration handles the initial state
      login: (user, token) => {
        // Pick first membership as default org if available
        const currentOrg = user.memberships?.[0]?.organizationId;
        set({ user, token, currentOrg, loading: false });
      },
      setOrg: (currentOrg) => {
        set({ currentOrg });
      },
      updateMemberships: (memberships) => {
        set((state) => {
          if (!state.user) return state;
          const newUser = { ...state.user, memberships };
          return { user: newUser };
        });
      },
      updateUser: (updatedFields) => {
        set((state) => {
          if (!state.user) return { user: updatedFields };
          // Preserve memberships while merging other profile details to prevent data loss (e.g. avatar disappearing)
          return { user: { ...state.user, ...updatedFields, memberships: state.user.memberships } };
        });
      },
      logout: () => {
        set({ user: null, token: null, currentOrg: null, loading: false });
        localStorage.clear();
        // Force redirect to root with hash login to avoid Render routing issues
        window.location.replace(window.location.origin + '/#/login');
      },
    }),
    {
      name: 'infino-auth-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
