import { create } from 'zustand';

interface ChecklistState {
  progress: Record<string, number>; // ticketId -> percent completion
  updateProgress: (ticketId: string, completedCount: number, totalCount: number) => void;
}

export const useChecklistStore = create<ChecklistState>((set) => ({
  progress: {},
  updateProgress: (ticketId, completed, total) => set((state) => {
    const p = total > 0 ? (completed / total) * 100 : 0;
    return { progress: { ...state.progress, [ticketId]: p } };
  }),
}));
