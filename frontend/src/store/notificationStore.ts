import { create } from 'zustand';
import api from '../services/api';

interface NotificationUser {
  firstName: string;
  lastName: string;
  email: string;
}

interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  link?: string;
  senderId?: NotificationUser;
}

interface NotificationStore {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
  addNotification: (notification: Notification) => void;
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,

  fetchNotifications: async () => {
    set({ loading: true });
    try {
      const res: any = await api.get('/notifications');
      if (res.success) {
        const notifs = res.data || [];
        set({ 
          notifications: notifs, 
          unreadCount: notifs.filter((n: any) => !n.isRead).length 
        });
      }
    } catch {
      // Silently fail — notifications are non-critical
    } finally {
      set({ loading: false });
    }
  },

  markAsRead: async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      const updatedNotifs = get().notifications.map(n => 
        n._id === id ? { ...n, isRead: true } : n
      );
      set({ 
        notifications: updatedNotifs, 
        unreadCount: updatedNotifs.filter(n => !n.isRead).length 
      });
    } catch (err) {
      console.error('Failed to mark as read', err);
    }
  },

  clearAll: async () => {
    // Mark all as read locally
    const allRead = get().notifications.map(n => ({ ...n, isRead: true }));
    set({ notifications: allRead, unreadCount: 0 });
    
    try {
      await api.patch('/notifications/read-all');
    } catch (err) {
      console.error('Failed to clear notifications', err);
    }
  },

  addNotification: (notification) => set((state) => ({
    notifications: [notification, ...state.notifications],
    unreadCount: state.unreadCount + (notification.isRead ? 0 : 1)
  }))
}));
