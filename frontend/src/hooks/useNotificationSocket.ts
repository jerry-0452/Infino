import { useEffect, useState, useCallback, useRef } from 'react';
import { getSocket } from '../services/socket';
import { useNotificationStore } from '../store/notificationStore';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { v4 as uuidv4 } from 'uuid';

export interface ToastMessage {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: Date;
}

export const useNotificationSocket = () => {
  const { addNotification, fetchNotifications } = useNotificationStore();
  const { token, user } = useAuthStore();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const processedNotificationsRef = useRef<Map<string, number>>(new Map());

  // Fetch existing notifications on mount
  useEffect(() => {
    if (token && user) {
      fetchNotifications();
    }
  }, [token, user]);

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
    
    const setupRooms = () => {
      if (!token || !user) return;
      
      // Join user-specific room for private notifications with JWT verification
      socket.emit('join', { userId: user._id, token });
      
      // Also join organization room for org-wide sync if needed
      const orgId = user.memberships?.[0]?.organizationId;
      if (orgId) {
        socket.emit('join-org', orgId);
      }
    };

    // Initial join
    if (socket.connected) {
      setupRooms();
    }

    // FIX: Re-join on every reconnection to maintain room membership
    socket.on('connect', setupRooms);

    const handleNotification = (data: any) => {
      // Double check recipient to avoid leaks if somehow received via org room
      if (data.recipientId && data.recipientId !== user._id) return;

      // Deduplicate burst notifications from reconnect/multi-room paths.
      const notifKey = String(
        data._id ||
        `${data.type || ''}:${data.chatId || ''}:${data.senderId || ''}:${data.message || ''}:${data.createdAt || ''}`
      );
      const now = Date.now();
      const lastSeen = processedNotificationsRef.current.get(notifKey);
      if (lastSeen && now - lastSeen < 10000) return;
      processedNotificationsRef.current.set(notifKey, now);
      processedNotificationsRef.current.forEach((ts, key) => {
        if (now - ts > 60000) processedNotificationsRef.current.delete(key);
      });
      
      console.log('--- Socket Notification Received ---', data);
      addToast({
        ...data,
        createdAt: data.createdAt || new Date().toISOString()
      });

      // System notification if tab is hidden
      if (document.visibilityState !== 'visible' && Notification.permission === 'granted') {
        new Notification(data.title || 'Infino Alert', {
          body: data.message || 'New notification received.',
          icon: '/favicon.svg'
        });
      }
      
      // Play notification sound
      try {
        const soundEnabled = useUIStore.getState().soundEnabled;
        if (soundEnabled) {
          // Use synthetic tone directly to avoid missing static asset 404s.
          const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
          if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
          }
          const oscillator = audioCtx.createOscillator();
          const gainNode = audioCtx.createGain();
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
          gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
          oscillator.connect(gainNode);
          gainNode.connect(audioCtx.destination);
          oscillator.start();
          oscillator.stop(audioCtx.currentTime + 0.35);
        }
      } catch {}
    };

    socket.on('notification', handleNotification);

    return () => {
      socket.off('connect', setupRooms);
      socket.off('notification', handleNotification);
    };
  }, [token, user, addToast]);

  return { toasts, removeToast };
};
