import { Server, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { Message } from './models/Message';
import { Chat } from './models/Chat';

export let io: Server;

// ─── FIX #1-3: One socket per user ─────────────────────────────
// Track userId → socketId so we can disconnect old connections
const activeUserSockets = new Map<string, string>();

// ─── FIX #4-5: Batching Buffer with overflow protection ────────
let messageBuffer: any[] = [];
const FLUSH_INTERVAL = 3000;
const MAX_BUFFER_SIZE = 1000;

// ─── Typing: track userId→userName per chat for proper cleanup ──
const typingUsers = new Map<string, Map<string, string>>();
const chatMembersCache = new Map<string, string[]>();
const CACHE_TTL = 60000;
const cacheTTLTimers = new Map<string, NodeJS.Timeout>();

// ─── FIX #7: Rate limiting per user (5 msg/sec) ────────────────
const userMessageCounts = new Map<string, number>();
const MAX_WORDS = 10000;

// ─── FIX #14: Track userId→userName for typing cleanup ─────────
const userNameMap = new Map<string, string>();

// ─── Helper: refresh member cache with TTL ──────────────────────
const refreshChatMembers = async (chatId: string) => {
  try {
    const chat = await Chat.findById(chatId).select('members');
    if (chat) {
      chatMembersCache.set(chatId, chat.members.map(m => String(m)));
      // Auto-expire cache after TTL
      if (cacheTTLTimers.has(chatId)) clearTimeout(cacheTTLTimers.get(chatId)!);
      cacheTTLTimers.set(chatId, setTimeout(() => {
        chatMembersCache.delete(chatId);
        cacheTTLTimers.delete(chatId);
      }, CACHE_TTL));
    }
  } catch (err) {
    console.error(`[SOCKET] Failed to refresh members for chat ${chatId}:`, err);
  }
};

// ─── Helper: validate sender is member ──────────────────────────
const isMember = (chatId: string, userId: string): boolean => {
  const members = chatMembersCache.get(chatId) || [];
  return members.includes(String(userId));
};

// ─── Helper: flush buffer to DB ─────────────────────────────────
const flushBuffer = async () => {
  if (messageBuffer.length === 0) return;

  const batch = [...messageBuffer];
  messageBuffer = [];

  try {
    await Message.insertMany(batch, { ordered: false });

    const chatIds = [...new Set(batch.map(m => m.chatId))];
    for (const cid of chatIds) {
      const latest = batch
        .filter(m => String(m.chatId) === String(cid))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      await Chat.findByIdAndUpdate(cid, {
        lastMessage: latest.type === 'TEXT'
          ? (latest.message?.substring(0, 100) || '')
          : `Sent ${latest.type.toLowerCase()}`,
        lastMessageAt: latest.createdAt,
        updatedAt: new Date()
      });
    }
  } catch (err) {
    console.error('[SOCKET] Batch message insert failed:', err);
    // On failure, don't lose messages — re-add to buffer (cap at MAX_BUFFER_SIZE)
    messageBuffer = [...batch.slice(-Math.floor(MAX_BUFFER_SIZE / 2)), ...messageBuffer].slice(0, MAX_BUFFER_SIZE);
  }
};

export const initSocket = (server: HttpServer) => {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    },
    // FIX #8: Server-side ping to detect dead connections faster
    pingInterval: 25000,
    pingTimeout: 20000
  });

  // ─── Periodic Batch Insert ──────────────────────────────────
  setInterval(flushBuffer, FLUSH_INTERVAL);

  // Clear rate limits every second
  setInterval(() => userMessageCounts.clear(), 1000);

  io.on('connection', (socket: Socket) => {
    let currentUserId: string | null = null;
    let currentUserName: string | null = null;

    // ─── FIX #1-3: Join personal room + deduplicate connections ──
    socket.on('join', (userId: string) => {
      currentUserId = userId;

      // Disconnect previous socket for this user (if any)
      const existingSocketId = activeUserSockets.get(userId);
      if (existingSocketId && existingSocketId !== socket.id) {
        const existingSocket = io.sockets.sockets.get(existingSocketId);
        if (existingSocket) {
          existingSocket.emit('force_disconnect', { reason: 'new_connection' });
          existingSocket.disconnect(true);
        }
      }
      activeUserSockets.set(userId, socket.id);
      socket.join(userId);
    });

    socket.on('join-org', (orgId: string) => {
      socket.join(orgId);
    });

    // ─── Join chat room (with membership validation) ──────────
    socket.on('chat:join', async (chatId: string) => {
      if (!chatMembersCache.has(chatId)) {
        await refreshChatMembers(chatId);
      }
      if (!currentUserId || !isMember(chatId, currentUserId)) {
        socket.emit('chat:error', { message: 'Access denied' });
        return;
      }
      socket.join(`chat:${chatId}`);
    });

    // ─── Leave chat room ──────────────────────────────────────
    socket.on('chat:leave', (chatId: string) => {
      socket.leave(`chat:${chatId}`);
      // FIX #14: Clean typing state when leaving
      if (currentUserId) {
        const chatTyping = typingUsers.get(chatId);
        if (chatTyping) {
          chatTyping.delete(currentUserId);
          socket.to(`chat:${chatId}`).emit('chat:typing_update', {
            chatId,
            users: Array.from(chatTyping.values())
          });
          if (chatTyping.size === 0) typingUsers.delete(chatId);
        }
      }
    });

    // ─── FIX #7: Typing indicators (server-side debounce) ─────
    socket.on('chat:typing_start', ({ chatId, userName }: { chatId: string; userName: string }) => {
      if (!currentUserId) return;
      currentUserName = userName;
      userNameMap.set(currentUserId, userName);

      if (!typingUsers.has(chatId)) typingUsers.set(chatId, new Map());
      typingUsers.get(chatId)!.set(currentUserId, userName);
      socket.to(`chat:${chatId}`).emit('chat:typing_update', {
        chatId,
        users: Array.from(typingUsers.get(chatId)!.values())
      });
    });

    socket.on('chat:typing_stop', ({ chatId, userName }: { chatId: string; userName: string }) => {
      if (!currentUserId) return;
      const chatTyping = typingUsers.get(chatId);
      if (chatTyping) {
        chatTyping.delete(currentUserId);
        socket.to(`chat:${chatId}`).emit('chat:typing_update', {
          chatId,
          users: Array.from(chatTyping.values())
        });
        if (chatTyping.size === 0) typingUsers.delete(chatId);
      }
    });

    // ─── Send message ────────────────────────────────────────
    socket.on('chat:send', async (payload: any, ack?: Function) => {
      const {
        chatId, senderId, senderName, message, type, mediaUrl, fileName, fileSize,
        tags, links, replyTo, tempId,
        // E2E encryption fields — server relays these without reading
        encrypted, iv, encryptedKeys
      } = payload;

      // FIX #7: Rate limit — 5 messages per second per user
      const count = userMessageCounts.get(senderId) || 0;
      if (count >= 5) {
        socket.emit('chat:error', { message: 'Rate limit exceeded. Please wait.' });
        ack?.({ error: 'rate_limited' });
        return;
      }
      userMessageCounts.set(senderId, count + 1);

      // FIX #10-12: Membership validation
      if (!isMember(chatId, senderId)) {
        await refreshChatMembers(chatId);
        if (!isMember(chatId, senderId)) {
          socket.emit('chat:error', { message: 'Not a member of this chat' });
          ack?.({ error: 'not_member' });
          return;
        }
      }

      // Word limit for unencrypted text messages only
      if (!encrypted && type === 'TEXT' && message) {
        const wordCount = message.split(/\s+/).filter(Boolean).length;
        if (wordCount > MAX_WORDS) {
          socket.emit('chat:error', { message: `Message exceeds ${MAX_WORDS} word limit` });
          ack?.({ error: 'word_limit' });
          return;
        }
      }

      // File size validation
      if (fileSize && fileSize > 5 * 1024 * 1024) {
        socket.emit('chat:error', { message: 'File exceeds 5MB limit' });
        ack?.({ error: 'file_too_large' });
        return;
      }

      const newMessage: any = {
        chatId,
        senderId,
        senderName,
        message: message || '',
        type: type || 'TEXT',
        mediaUrl,
        fileName,
        fileSize,
        tags: tags || [],
        links: links || [],
        replyTo,
        tempId,
        isEdited: false,
        isDeleted: false,
        deletedFor: [],
        encrypted: !!encrypted,
        createdAt: new Date()
      };

      // E2E: pass through encryption fields (server never reads plaintext)
      if (encrypted) {
        newMessage.iv = iv;
        newMessage.encryptedKeys = encryptedKeys;
      }

      // 1. Broadcast instantly to chat room (no DB delay)
      io.to(`chat:${chatId}`).emit('chat:message', newMessage);

      // 2. FIX #4-5: Buffer for batch DB insert with overflow protection
      messageBuffer.push(newMessage);
      if (messageBuffer.length >= MAX_BUFFER_SIZE) {
        flushBuffer();
      }

      // 3. ACK to sender (FIX #8: delivery confirmation)
      ack?.({ success: true, tempId });

      // 4. FIX #6: Lightweight notifications to other members
      // For encrypted messages, notification text is generic (no content leak)
      const members = chatMembersCache.get(chatId) || [];
      members.forEach((memberId: string) => {
        if (memberId !== String(senderId)) {
          io.to(memberId).emit('notification', {
            type: 'message',
            chatId,
            senderId,
            senderName,
            text: encrypted
              ? 'Sent an encrypted message'
              : type === 'TEXT'
                ? (message?.substring(0, 50) + (message?.length > 50 ? '...' : ''))
                : `Sent ${(type || 'file').toLowerCase()}`
          });
        }
      });
    });

    // ─── Edit message (real-time broadcast) ──────────────────
    socket.on('chat:edit', (payload: any) => {
      io.to(`chat:${payload.chatId}`).emit('chat:message_edited', {
        messageId: payload.messageId,
        chatId: payload.chatId,
        text: payload.text,
        senderId: payload.senderId,
        // E2E: relay encrypted edit fields
        encrypted: payload.encrypted,
        iv: payload.iv,
        encryptedKeys: payload.encryptedKeys
      });
    });

    // ─── Delete message (real-time broadcast) ────────────────
    socket.on('chat:delete', (payload: { chatId: string; messageId: string; senderId: string }) => {
      io.to(`chat:${payload.chatId}`).emit('chat:message_deleted', {
        messageId: payload.messageId,
        chatId: payload.chatId,
        senderId: payload.senderId
      });
    });

    // ─── FIX #11: Group exit — remove user from socket room ──
    socket.on('chat:exit_group', async (payload: { chatId: string; userId: string }) => {
      // Remove from cache
      const members = chatMembersCache.get(payload.chatId);
      if (members) {
        chatMembersCache.set(payload.chatId, members.filter(m => m !== payload.userId));
      }
      // Find the target user's socket and remove from room
      const targetSocketId = activeUserSockets.get(payload.userId);
      if (targetSocketId) {
        const targetSocket = io.sockets.sockets.get(targetSocketId);
        if (targetSocket) {
          targetSocket.leave(`chat:${payload.chatId}`);
        }
      }
      // Notify remaining members
      io.to(`chat:${payload.chatId}`).emit('chat:members_changed', { chatId: payload.chatId });
    });

    // ─── Group membership changed (real-time broadcast) ──────
    socket.on('chat:member_update', async (payload: { chatId: string }) => {
      await refreshChatMembers(payload.chatId);
      io.to(`chat:${payload.chatId}`).emit('chat:members_changed', { chatId: payload.chatId });
    });

    // ─── FIX #14: Disconnect — full cleanup ─────────────────
    socket.on('disconnect', () => {
      if (currentUserId) {
        // Only remove from active sockets if this is still the active socket
        if (activeUserSockets.get(currentUserId) === socket.id) {
          activeUserSockets.delete(currentUserId);
        }

        // Clean up typing states across all chats
        typingUsers.forEach((chatTyping, chatId) => {
          if (chatTyping.has(currentUserId!)) {
            chatTyping.delete(currentUserId!);
            io.to(`chat:${chatId}`).emit('chat:typing_update', {
              chatId,
              users: Array.from(chatTyping.values())
            });
            if (chatTyping.size === 0) typingUsers.delete(chatId);
          }
        });

        // Clean up user name map
        userNameMap.delete(currentUserId);
      }
    });
  });

  return io;
};

// ─── Utility: Invalidate cache when group membership changes ──
export const invalidateChatCache = (chatId: string) => {
  chatMembersCache.delete(chatId);
  if (cacheTTLTimers.has(chatId)) {
    clearTimeout(cacheTTLTimers.get(chatId)!);
    cacheTTLTimers.delete(chatId);
  }
};

// ─── Utility: Remove user from a specific chat room ───────────
export const removeUserFromChatRoom = (userId: string, chatId: string) => {
  const socketId = activeUserSockets.get(userId);
  if (socketId) {
    const socket = io?.sockets?.sockets?.get(socketId);
    if (socket) socket.leave(`chat:${chatId}`);
  }
};
