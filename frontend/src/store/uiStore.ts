import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeType = 'dark' | 'soft_dark';

export const THEMES: { id: ThemeType; label: string; emoji: string; bg: string; text: string }[] = [
  { id: 'dark',      label: 'Dark',       emoji: '🌑',  bg: '#0d1117',  text: '#f0f6fc' },
  { id: 'soft_dark', label: 'Soft Dark',  emoji: '🌙',  bg: '#1e2130',  text: '#e2e8f0' },
];

interface UIState {
  theme: ThemeType;
  isProjectModalOpen: boolean;
  isTicketModalOpen: boolean;
  isSidebarCollapsed: boolean;
  isMobileMenuOpen: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeType) => void;
  setProjectModal: (open: boolean) => void;
  setTicketModal: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: 'soft_dark',
      isProjectModalOpen: false,
      isTicketModalOpen: false,
      isSidebarCollapsed: false,
      isMobileMenuOpen: false,
      toggleTheme: () => set((state) => {
        const ids = THEMES.map(t => t.id);
        const currentIdx = ids.indexOf(state.theme);
        const nextIdx = (currentIdx + 1) % ids.length;
        return { theme: ids[nextIdx] };
      }),
      setTheme: (theme) => set({ theme }),
      setProjectModal: (isProjectModalOpen) => set({ isProjectModalOpen }),
      setTicketModal: (isTicketModalOpen) => set({ isTicketModalOpen }),
      setSidebarCollapsed: (isSidebarCollapsed) => set({ isSidebarCollapsed }),
      setMobileMenuOpen: (isMobileMenuOpen) => set({ isMobileMenuOpen }),
      soundEnabled: true,
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
    }),
    {
      name: 'infino-ui-storage',
    }
  )
);
