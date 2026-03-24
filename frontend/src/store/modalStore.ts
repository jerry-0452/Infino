import { create } from 'zustand';

interface ModalState {
  isCreateTicketOpen: boolean;
  openCreateTicket: () => void;
  closeCreateTicket: () => void;
}

export const useModalStore = create<ModalState>((set) => ({
  isCreateTicketOpen: false,
  openCreateTicket: () => set({ isCreateTicketOpen: true }),
  closeCreateTicket: () => set({ isCreateTicketOpen: false }),
}));
