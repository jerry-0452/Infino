import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeType = 'light' | 'dark' | 'soft_dark' | 'nord' | 'dracula' | 'synthwave' | 'mocha';

export const THEMES: { id: ThemeType; label: string; emoji: string; bg: string; text: string }[] = [
  { id: 'light',     label: 'Light',      emoji: '☀️',  bg: '#ffffff',  text: '#0f172a' },
  { id: 'dark',      label: 'Dark',       emoji: '🌑',  bg: '#0d1117',  text: '#f0f6fc' },
  { id: 'soft_dark', label: 'Soft Dark',  emoji: '🌙',  bg: '#1e2130',  text: '#e2e8f0' },
  { id: 'nord',      label: 'Nord',       emoji: '❄️',  bg: '#2e3440',  text: '#eceff4' },
  { id: 'dracula',   label: 'Dracula',    emoji: '🧛',  bg: '#282a36',  text: '#f8f8f2' },
  { id: 'synthwave', label: 'Synthwave',  emoji: '🌆',  bg: '#2b213a',  text: '#ff7edb' },
  { id: 'mocha',     label: 'Mocha',      emoji: '☕',  bg: '#1e1e2e',  text: '#cdd6f4' },
];

interface UIState {
  theme: ThemeType;
  isProjectModalOpen: boolean;
  isTicketModalOpen: boolean;
  isSidebarCollapsed: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeType) => void;
  setProjectModal: (open: boolean) => void;
  setTicketModal: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: 'light',
      isProjectModalOpen: false,
      isTicketModalOpen: false,
      isSidebarCollapsed: false,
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
      soundEnabled: true,
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
    }),
    {
      name: 'infino-ui-storage',
    }
  )
);
