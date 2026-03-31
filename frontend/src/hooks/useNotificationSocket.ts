import { useEffect, useState, useCallback } from 'react';
import { getSocket } from '../services/socket';
import { useNotificationStore } from '../store/notificationStore';
import { useAuthStore } from '../store/authStore';
import { v4 as uuidv4 } from 'uuid';

export interface ToastMessage {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: Date;
}

export const useNotificationSocket = () => {
  const { addNotification } = useNotificationStore();
  const { token, user } = useAuthStore();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((notif: any) => {
    const newToast: ToastMessage = {
      id: uuidv4(),
      type: notif.type || 'DEFAULT',
      title: notif.title || 'Nexus Alert',
      message: notif.message || 'New operation complete.',
      timestamp: new Date()
    };
    setToasts((prev) => [newToast, ...prev].slice(0, 3)); // Max 3 toasts at once
    
    // Also push to persistent store
    addNotification({
      _id: notif._id || uuidv4(),
      type: notif.type,
      title: notif.title,
      message: notif.message,
      isRead: false,
      createdAt: new Date().toISOString(),
      link: notif.link,
      senderId: notif.senderId
    });
  }, [addNotification]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    if (!token || !user) return;

    const socket = getSocket();
    
    // Join user-specific room for notifications
    socket.emit('join', user._id);
    
    // Also join organization room for org-wide notifications
    const orgId = user.memberships?.[0]?.organizationId;
    if (orgId) {
      socket.emit('join-org', orgId);
    }

    const handleNotification = (data: any) => {
      // Only show notification if it's for the current user
      if (data.recipientId && data.recipientId !== user._id) return;
      
      console.log('--- Socket Notification Received ---', data);
      addToast(data);
      
      // Play a subtle notification sound
      try {
        const audio = new Audio('/notification.mp3'); 
        audio.volume = 0.2;
        audio.play().catch(() => {});
      } catch {}
    };

    socket.on('notification', handleNotification);

    return () => {
      socket.off('notification', handleNotification);
    };
  }, [token, user, addToast]);

  return { toasts, removeToast };
};
