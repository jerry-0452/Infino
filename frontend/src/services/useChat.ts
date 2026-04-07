import { useState, useEffect, useCallback, useRef } from 'react';
import { getSocket } from './socket';
import { chatDb } from './chatDb';
import api from './api';
import { useAuthStore } from '../store/authStore';
import { v4 as uuidv4 } from 'uuid';

export const useChat = (chatId?: string) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  
  const { user, currentOrg } = useAuthStore();
  const socket = getSocket();
  const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;
  const ownerId = user?._id || '';

  const typingTimeoutRef = useRef<any>(null);

  // 1. Fetch Chats List with Local-First Strategy
  const fetchChats = useCallback(async () => {
    if (!ownerId) return;
    try {
      const localChats = await chatDb.getChats(ownerId);
      if (localChats.length > 0) setChats(localChats);

      const res: any = await api.get(`/chats?organizationId=${orgId}`);
      if (res.success) {
        setChats(res.data);
        await chatDb.saveChats(res.data, ownerId);
      }
    } catch (err) {
      console.error('Fetch chats failed', err);
    }
  }, [orgId, ownerId]);

  // 2. Fetch Message History with Dynamic Merger (Core Requirement #6, #11)
  const fetchMessages = useCallback(async (cid: string) => {
    if (!ownerId) return;
    setLoading(true);
    try {
      // 2a. Load instantly from IndexedDB (Core Requirement #12)
      const localMsgs = await chatDb.getMessages(cid, ownerId);
      setMessages(localMsgs);

      // 2b. Fetch from Server and Merge (Source of Truth)
      const res: any = await api.get(`/chats/${cid}/messages?limit=100`);
      if (res.success) {
        const serverMsgs = res.data;
        
        setMessages(prev => {
          // Merge logic: use Map for O(1) deduplication by _id or tempId
          const mergedMap = new Map();
          
          // Add local ones first (including optimistic ones not yet on server)
          prev.forEach(m => mergedMap.set(m._id || m.tempId, m));
          
          // Overwrite with server source of truth
          serverMsgs.forEach((m: any) => mergedMap.set(m._id || m.tempId, m));
          
          return Array.from(mergedMap.values())
            .sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        });

        await chatDb.saveMessages(serverMsgs, ownerId);
      }
    } catch (err) {
      console.error('Fetch messages failed', err);
    } finally {
      setLoading(false);
    }
  }, [ownerId]);

  // 3. Send Message (Core Requirement #2, #10)
  const sendMessage = useCallback((cid: string, text: string, type = 'TEXT', extras = {}) => {
    if (!text.trim() && type === 'TEXT') return;

    const tempId = uuidv4();
    const payload = {
      chatId: cid,
      senderId: user?._id,
      senderName: `${user?.firstName} ${user?.lastName}`,
      message: text,
      type,
      tempId,
      createdAt: new Date().toISOString(),
      ...extras
    };

    // Optimistic Update (Instant Visibility)
    setMessages(prev => [payload, ...prev]);
    chatDb.saveMessage(payload, ownerId);

    // Socket Emit
    socket.emit('chat:send', payload);
  }, [user, socket, ownerId]);

  // 4. Typing Indicators logic
  const sendTypingStatus = useCallback((isTyping: boolean) => {
    if (!chatId || !user) return;
    socket.emit(isTyping ? 'chat:typing_start' : 'chat:typing_stop', {
      chatId,
      userName: user.firstName
    });
  }, [chatId, user, socket]);

  const handleKeyPress = () => {
    sendTypingStatus(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => sendTypingStatus(false), 2000);
  };

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId);
      socket.emit('chat:join', chatId);
    }

    const handleNewMessage = (msg: any) => {
        if (msg.chatId === chatId) {
            setMessages(prev => {
                const filtered = prev.filter(p => !p.tempId || p.tempId !== msg.tempId);
                if (msg._id && filtered.find(p => p._id === msg._id)) return prev;
                const newList = [msg, ...filtered];
                return newList.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            });
            chatDb.saveMessage(msg, ownerId);
        }
        setChats(prev => prev.map(c => c._id === msg.chatId ? { ...c, lastMessage: msg.message, updatedAt: msg.createdAt } : c));
    };

    const handleTypingUpdate = (users: string[]) => {
      setTypingUsers(users.filter(u => u !== user?.firstName));
    };

    socket.on('chat:message', handleNewMessage);
    socket.on('chat:typing_update', handleTypingUpdate);

    return () => {
      socket.off('chat:message', handleNewMessage);
      socket.off('chat:typing_update', handleTypingUpdate);
    };
  }, [chatId, fetchMessages, socket, ownerId, user?.firstName]);

  const deleteMessage = useCallback(async (msgId: string) => {
    try {
      const res: any = await api.delete(`/chats/messages/${msgId}`);
      if (res.success) {
        setMessages(prev => prev.filter(m => m._id !== msgId));
      }
    } catch (err) {
      console.error('Delete message failed', err);
    }
  }, []);

  return { 
    messages, 
    chats, 
    loading, 
    typingUsers,
    sendMessage, 
    fetchMessages, 
    fetchChats, 
    deleteMessage,
    handleKeyPress
  };
};
