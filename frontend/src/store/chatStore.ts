import { create } from 'zustand';

interface ChatStore {
  chats: any[];
  totalUnreadCount: number;
  setChats: (chatsOrUpdater: any[] | ((prev: any[]) => any[])) => void;
  updateChat: (chatId: string, updates: any) => void;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  chats: [],
  totalUnreadCount: 0,
  setChats: (chatsOrUpdater) => {
    set((state) => {
      const newChats = typeof chatsOrUpdater === 'function' ? chatsOrUpdater(state.chats) : chatsOrUpdater;
      const total = newChats.reduce((sum: number, c: any) => sum + (c.unreadCount || 0), 0);
      return { chats: newChats, totalUnreadCount: total };
    });
  },
  updateChat: (chatId, updates) => {
    const newChats = get().chats.map(c => {
      if (c._id === chatId) {
        const merged = { ...c, ...updates };
        return merged;
      }
      return c;
    });
    const total = newChats.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    set({ chats: newChats, totalUnreadCount: total });
  }
}));
