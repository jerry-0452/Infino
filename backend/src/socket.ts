import { Server, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { Message } from './models/Message';
import { Chat } from './models/Chat';
import { User } from './models/User';

export let io: Server;

// ─── FIX #1-3: One socket per user ─────────────────────────────
import jwt from 'jsonwebtoken';
// ─── FIX #1-3: One socket per user ─────────────────────────────
import { handleMediasoupEvents } from './utils/mediasoupSocket';
// Track userId → socketId so we can disconnect old connections
const activeUserSockets = new Map<string, string>();

// ─── Typing: track userId→userName per chat for proper cleanup ──
const typingUsers = new Map<string, Map<string, string>>();
const typingTimeouts = new Map<string, NodeJS.Timeout>(); // Key: chatId:userId

const chatMembersCache = new Map<string, string[]>();
const CACHE_TTL = 60000;
const cacheTTLTimers = new Map<string, NodeJS.Timeout>();

// ─── FIX #7: Rate limiting per user (5 msg/sec) ────────────────
const userMessageCounts = new Map<string, number>();
const MAX_WORDS = 5000;

// ─── FIX #14: Track userId→userName for typing cleanup ─────────
const userNameMap = new Map<string, string>();

type CallMode = 'audio' | 'video';
type ActiveCall = {
  callId: string;
  chatId: string;
  orgId: string;
  mode: CallMode;
  initiatorId: string;
  participants: Set<string>;
  invitedMembers: string[];
  noResponseMembers: Set<string>;
  callerName: string;
  startedLogged: boolean;
  missedLogged: boolean;
  createdAt: number;
  expiresAt: number;
  ended: boolean;
};

const activeCalls = new Map<string, ActiveCall>();
const activeCallByChat = new Map<string, string>();
const userActiveCall = new Map<string, string>(); // userId -> callId
const CALL_RING_TIMEOUT_MS = 45000;
const generateCallId = () => `call_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const logCallStarted = async (chatId: string, mode: CallMode, callerName: string) => {
  try {
    const callLabel = mode === 'audio' ? 'voice' : 'video';
    const msg = await Message.create({
      chatId,
      senderId: 'SYSTEM',
      senderName: 'Infino System',
      message: `${callerName} started a ${callLabel} call`,
      type: 'CALL',
      callData: {
        type: mode === 'audio' ? 'voice' : 'video',
        status: 'started',
        participants: []
      },
      isEdited: false,
      isDeleted: false,
      deletedFor: [],
      readBy: [],
      encrypted: false
    });
    io.to(`chat:${chatId}`).emit('chat:message', msg);
    io.to(`chat:${chatId}`).emit('chat:members_changed', { chatId, reason: 'call_started_logged' });
  } catch (err) {
    console.error('[RTC] Failed to log call start:', err);
  }
};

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

const isMemberFromDb = async (chatId: string, userId: string): Promise<boolean> => {
  try {
    const chat = await Chat.findById(chatId).select('members');
    if (!chat) return false;
    return chat.members.some((m: any) => String(m) === String(userId));
  } catch {
    return false;
  }
};

const getChatMetaForCall = async (chatId: string) => {
  const chat = await Chat.findById(chatId).select('members organizationId');
  if (!chat) return null;
  return {
    members: chat.members.map((m: any) => String(m)),
    orgId: String(chat.organizationId)
  };
};

const logMissedCall = async (
  chatId: string,
  receiverIds: string[],
  mode: CallMode,
  initiatorName: string
) => {
  try {
    const callLabel = mode === 'audio' ? 'voice' : 'video';
    const targetUsers = await User.find({ _id: { $in: receiverIds } }).select('firstName lastName');
    const targetName = targetUsers.map((u: any) => `${u.firstName} ${u.lastName}`.trim()).filter(Boolean).join(', ');
    const msg = await Message.create({
      chatId,
      senderId: 'SYSTEM',
      senderName: 'Infino System',
      message: targetName 
        ? `Missed ${callLabel} call from ${initiatorName} for ${targetName}`
        : `Missed ${callLabel} call from ${initiatorName}`,
      type: 'CALL',
      callData: {
        type: mode === 'audio' ? 'voice' : 'video',
        status: 'missed',
        participants: receiverIds
      },
      isEdited: false,
      isDeleted: false,
      deletedFor: [],
      readBy: [],
      encrypted: false
    });
    io.to(`chat:${chatId}`).emit('chat:message', msg);
    io.to(`chat:${chatId}`).emit('chat:members_changed', { chatId, reason: 'missed_call_logged', receiverIds });
  } catch (err) {
    console.error('[RTC] Failed to log missed call:', err);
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

  // Clear rate limits every second
  setInterval(() => userMessageCounts.clear(), 1000);

  io.on('connection', (socket: Socket) => {
    let currentUserId: string | null = null;
    let currentUserName: string | null = null;

    // ─── FIX #1-3: Join personal room + deduplicate connections ──
    socket.on('join', async (payload: { userId: string, token: string }) => {
      const { userId, token } = payload;
      
      // ─── VERIFY JWT ──────────────────────────────────────────
      let decodedToken: any = null;
      try {
        decodedToken = jwt.verify(token, process.env.JWT_SECRET || 'secret');
        if (String(decodedToken.userId) !== String(userId)) {
          socket.emit('error', { message: 'Security Protocol Violation: Impersonation detected.' });
          return;
        }
      } catch (err) {
        socket.emit('error', { message: 'Authentication failed. Please log in again.' });
        return;
      }

      currentUserId = userId;
      // Store verified memberships for org-level validation
      (socket as any)._verifiedMemberships = decodedToken.memberships || [];

      // Fetch and cache the user's real name (server-authoritative)
      try {
        const dbUser = await User.findById(userId).select('firstName lastName');
        if (dbUser) {
          currentUserName = `${dbUser.firstName} ${dbUser.lastName}`;
        }
      } catch (e) { /* non-critical */ }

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

      // Status tracking
      await User.findByIdAndUpdate(userId, { isOnline: true });
      io.emit('user:status_change', { userId, isOnline: true });
    });

    // ─── SECURITY FIX: Validate org membership before joining org room ──
    socket.on('join-org', (orgId: string) => {
      if (!currentUserId) {
        socket.emit('error', { message: 'Authentication required before joining organization.' });
        return;
      }
      // Check verified JWT memberships (set during 'join')
      const memberships = (socket as any)._verifiedMemberships || [];
      const isMemberOfOrg = memberships.some((m: any) => String(m.organizationId) === String(orgId));
      if (!isMemberOfOrg) {
        socket.emit('error', { message: 'Access denied: Not a member of this organization.' });
        return;
      }
      socket.join(orgId);
    });

    // ─── Mediasoup Handlers (SFU integration) ───
    handleMediasoupEvents(socket, io, () => currentUserId);

    // ─── Join chat room (with membership validation) ──────────
    socket.on('chat:join', async (chatId: string) => {
      if (!chatMembersCache.has(chatId)) {
        await refreshChatMembers(chatId);
      }
      if (!currentUserId) {
        socket.emit('chat:error', { message: 'Access denied' });
        return;
      }
      const allowedByCache = isMember(chatId, currentUserId);
      const allowedByDb = allowedByCache ? true : await isMemberFromDb(chatId, currentUserId);
      if (!allowedByDb) {
        socket.emit('chat:error', { message: 'Access denied' });
        return;
      }
      if (!allowedByCache) {
        await refreshChatMembers(chatId);
      }
      socket.join(`chat:${chatId}`);
    });

    socket.on('user:activity', async ({ userId, isOnline }: { userId: string; isOnline: boolean }) => {
      if (!userId) return;
      await User.findByIdAndUpdate(userId, { isOnline, lastActive: new Date() });
      io.emit('user:status_change', { userId, isOnline, lastActive: new Date() });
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

    // ─── Real-Time Typing Indicators (Spec-Compliant) ────────
    const handleTypingEvent = (chatId: string, userName: string, isTyping: boolean) => {
      if (!currentUserId) return;
      currentUserName = userName;
      userNameMap.set(currentUserId, userName);

      const timeoutKey = `${chatId}:${currentUserId}`;

      if (isTyping) {
        if (!typingUsers.has(chatId)) typingUsers.set(chatId, new Map());
        typingUsers.get(chatId)!.set(currentUserId, userName);

        // Clear existing timeout if user was already typing
        if (typingTimeouts.has(timeoutKey)) {
          clearTimeout(typingTimeouts.get(timeoutKey)!);
        }

        // Set a 6s safety timeout to clear typing status if client stops sending events
        const timeout = setTimeout(() => {
          const chatTyping = typingUsers.get(chatId);
          if (chatTyping && chatTyping.has(currentUserId!)) {
            chatTyping.delete(currentUserId!);
            if (chatTyping.size === 0) typingUsers.delete(chatId);
            
            io.to(`chat:${chatId}`).emit('chat:typing_update', {
              chatId,
              users: Array.from(chatTyping.values())
            });
          }
          typingTimeouts.delete(timeoutKey);
        }, 6000);

        typingTimeouts.set(timeoutKey, timeout);
      } else {
        const chatTyping = typingUsers.get(chatId);
        if (chatTyping) {
          chatTyping.delete(currentUserId);
          if (chatTyping.size === 0) typingUsers.delete(chatId);
        }
        
        // Clear timeout as user manually stopped typing
        if (typingTimeouts.has(timeoutKey)) {
          clearTimeout(typingTimeouts.get(timeoutKey)!);
          typingTimeouts.delete(timeoutKey);
        }
      }

      const activeTyping = typingUsers.get(chatId);
      socket.to(`chat:${chatId}`).emit('chat:typing_update', {
        chatId,
        users: activeTyping ? Array.from(activeTyping.values()) : []
      });
    };


    socket.on('typing', (data) => handleTypingEvent(data.chatId, data.userName, true));
    socket.on('stop_typing', (data) => handleTypingEvent(data.chatId, data.userName, false));

    // Compatibility support for prefixed events
    socket.on('chat:typing_start', (data) => handleTypingEvent(data.chatId, data.userName, true));
    socket.on('chat:typing_stop', (data) => handleTypingEvent(data.chatId, data.userName, false));

    socket.on('chat:read', async ({ chatId, userId }: { chatId: string; userId: string }) => {
      if (!userId || !chatId) return;
      
      // Find IDs of messages about to be marked as read
      const unreadMessages = await Message.find(
        { chatId, isDeleted: false, senderId: { $ne: userId }, readBy: { $ne: userId } },
        { _id: 1 }
      );
      const messageIds = unreadMessages.map(m => String(m._id));

      if (messageIds.length === 0) return; // Nothing to mark

      await Message.updateMany(
        { chatId, isDeleted: false, senderId: { $ne: userId }, readBy: { $ne: userId } },
        { $push: { readBy: userId } }
      );

      // Also update the chat model's lastMessageReadBy for instant list updates
      await Chat.findByIdAndUpdate(chatId, {
        $addToSet: { lastMessageReadBy: userId }
      });

      // FIX: Cancel email reminder if user reads the message
      const { cancelUnreadMessageReminder } = require('./services/emailService');
      cancelUnreadMessageReminder(userId, chatId).catch(console.error);

      // Broadcast read receipt to chat room (for tick marks)
      io.to(`chat:${chatId}`).emit('chat:messages_read', { chatId, readerId: userId, messageIds });

      // FIX: Also emit unread_reset to the READER's personal room
      // This ensures their sidebar unread count updates in real-time
      io.to(userId).emit('chat:unread_reset', { chatId, userId });
    });

    // ─── Send message ────────────────────────────────────────
    socket.on('chat:send', async (payload: any, ack?: Function) => {
      // ─── SECURITY FIX #5: IDENTITY ENFORCEMENT ─────────────
      // NEVER trust client-supplied senderId. Always use server-verified identity.
      if (!currentUserId) {
        socket.emit('chat:error', { message: 'Authentication required.' });
        ack?.({ error: 'unauthenticated' });
        return;
      }
      const senderId = currentUserId; // Server-authoritative identity
      const senderName = currentUserName || payload.senderName || 'Unknown'; // Server-verified name

      const {
        chatId, message, type, mediaUrl, fileName, fileSize,
        tags, links, replyTo, replyToContext, tempId,
        // E2E encryption fields — server relays these without reading
        encrypted, iv, encryptedKeys
      } = payload;

      // ─── SECURITY FIX #4: MEDIA URL VALIDATION ─────────────
      // Only allow media URLs from our own upload endpoint
      if (mediaUrl && typeof mediaUrl === 'string') {
        let isLocalUpload = mediaUrl.startsWith('/uploads/') || mediaUrl.startsWith(process.env.API_URL || 'http://localhost');
        // Also allow absolute URLs that still point to /uploads/* (CDN/proxy domain safe path)
        if (!isLocalUpload) {
          try {
            const parsed = new URL(mediaUrl);
            isLocalUpload = parsed.pathname.startsWith('/uploads/');
          } catch {
            isLocalUpload = false;
          }
        }
        if (!isLocalUpload) {
          socket.emit('chat:error', { message: 'Invalid media source. Only Infino-hosted files are allowed.' });
          ack?.({ error: 'invalid_media_url' });
          return;
        }
      }

      // FIX #7: Rate limit — 3 messages per second per user
      const count = userMessageCounts.get(senderId) || 0;
      if (count >= 3) {
        socket.emit('chat:error', { message: 'Rate limit exceeded. Please wait.' });
        ack?.({ error: 'rate_limited' });
        return;
      }
      userMessageCounts.set(senderId, count + 1);

      // FIX #10-12: Membership validation
      if (!isMember(chatId, senderId)) {
        await refreshChatMembers(chatId);
        const allowedByCache = isMember(chatId, senderId);
        const allowedByDb = allowedByCache ? true : await isMemberFromDb(chatId, senderId);
        if (!allowedByDb) {
          socket.emit('chat:error', { message: 'Not a member of this chat' });
          ack?.({ error: 'not_member' });
          return;
        }
        // Cache was stale; refresh once for consistent subsequent checks.
        if (!allowedByCache) {
          await refreshChatMembers(chatId);
        }
      }

      const { encrypt } = require('./utils/crypto');

      // Word limit for unencrypted text messages only
      if (!encrypted && type === 'TEXT' && message) {
        const wordCount = message.split(/\s+/).filter(Boolean).length;
        if (wordCount > MAX_WORDS) {
          socket.emit('chat:error', { message: `Message exceeds ${MAX_WORDS} word limit` });
          ack?.({ error: 'word_limit' });
          return;
        }
      }

      // File size validation (Proper English Message as requested)
      if (fileSize && fileSize > 5 * 1024 * 1024) {
        socket.emit('chat:error', { message: 'The file you are trying to share exceeds the 5MB limit. Please compress it or use a smaller version.' });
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
        replyToContext,
        tempId,
        isEdited: false,
        isDeleted: false,
        deletedFor: [],
        readBy: [],
        encrypted: !!encrypted,
        createdAt: new Date()
      };

      // Server-side encryption if client hasn't done it (Encryption at Rest)
      if (!encrypted && type === 'TEXT' && message) {
        const crypt = encrypt(message);
        newMessage.message = crypt.content;
        newMessage.iv = crypt.iv;
        newMessage.encrypted = true;
      } else if (encrypted) {
        newMessage.iv = iv;
        newMessage.encryptedKeys = encryptedKeys;
      }

      let savedDoc;
      try {
        // FIX #7: Avoid duplication using tempId
        if (tempId) {
          const existing = await Message.findOne({ tempId });
          if (existing) {
            ack?.({ success: true, tempId, _id: existing._id });
            return;
          }
        }
        savedDoc = await Message.create(newMessage);
      } catch (err) {
        console.error('[SOCKET] Message insert failed:', err);
        socket.emit('chat:error', { message: 'Failed to reach Infino Engine. Please check your connection.' });
        ack?.({ error: 'db_error' });
        return;
      }


      const savedMessage = savedDoc.toJSON() as any;
      savedMessage.tempId = tempId;

      // 1. Broadcast instantly to chat room (with DB inserted _id)
      const { decrypt } = require('./utils/crypto');
      const decryptedForBroadcast = { ...savedMessage };
      
      // SECURITY: Only decrypt server-side encrypted messages for broadcast.
      // E2E messages (with encryptedKeys) are relayed as-is — only clients can decrypt them.
      if (savedMessage.encrypted && savedMessage.iv && !savedMessage.encryptedKeys) {
        try {
          const plain = decrypt({ content: savedMessage.message, iv: savedMessage.iv });
          if (plain) {
            decryptedForBroadcast.message = plain;
            decryptedForBroadcast.encrypted = false;
          }
        } catch (e) {
          console.error('[SOCKET] Server decryption failed for broadcast:', e);
        }
      }

      // Broadcast to chat room (for users who have this chat open)
      io.to(`chat:${chatId}`).emit('chat:message', decryptedForBroadcast);

      // ─── PERFORMANCE FIX #3: Only broadcast to personal rooms for
      // members NOT currently in the chat room (avoids redundant events)
      const allMembers = chatMembersCache.get(chatId) || [];
      const chatRoomName = `chat:${chatId}`;
      const chatRoomSockets = await io.in(chatRoomName).fetchSockets();
      const usersInChatRoom = new Set<string>();
      chatRoomSockets.forEach(s => {
        // Find which userId this socket belongs to
        for (const [uid, sid] of activeUserSockets.entries()) {
          if (sid === s.id) usersInChatRoom.add(uid);
        }
      });
      allMembers.forEach((memberId: string) => {
        // Only send to personal room if user is NOT already in the chat room
        if (!usersInChatRoom.has(memberId)) {
          io.to(memberId).emit('chat:message', decryptedForBroadcast);
        }
      });

      // 3. Update chat summary with latest message
      // Preserve E2E metadata for client-side decryption after refresh.
      let previewText: string;
      const isE2EMessage = !!(savedMessage.encrypted && savedMessage.encryptedKeys);
      if (type === 'TEXT') {
        if (isE2EMessage) {
          previewText = savedMessage.message || 'New message';
        } else if (decryptedForBroadcast && decryptedForBroadcast.encrypted === false && decryptedForBroadcast.message) {
          previewText = decryptedForBroadcast.message.substring(0, 100);
        } else {
          // Fallback: try server-side decryption of original message
          try {
            const plain = decrypt({ content: newMessage.message, iv: newMessage.iv });
            previewText = plain ? plain.substring(0, 100) : 'New message';
          } catch {
            previewText = 'New message';
          }
        }
      } else {
        previewText = `Sent ${type.toLowerCase()}`;
      }

      // ─── FLOW FIX #2a: Clear deletedFor on new message ─────
      // When a new message arrives, re-surface the chat for all members
      // who had previously "deleted" it (WhatsApp behavior: new message = chat reappears)
      await Chat.findByIdAndUpdate(chatId, {
        lastMessage: previewText || 'New message',
        lastMessageSenderId: senderId,
        lastMessageReadBy: [senderId],
        lastMessageAt: savedDoc.createdAt,
        lastMessageIv: isE2EMessage ? savedMessage.iv : undefined,
        lastMessageEncrypted: isE2EMessage ? true : false,
        lastMessageEncryptedKeys: isE2EMessage ? savedMessage.encryptedKeys : undefined,
        deletedFor: [],  // Clear: new message re-surfaces chat for everyone
        updatedAt: new Date()
      });

      // 2. ACK to sender
      ack?.({ success: true, tempId, _id: savedDoc._id });

      // 4. Handle Mentions: Notify tagged users in real-time
      if (tags && Array.isArray(tags) && tags.length > 0) {
        tags.forEach((taggedUserId: string) => {
          if (String(taggedUserId) !== String(senderId)) {
            io.to(String(taggedUserId)).emit('chat:mention', {
              chatId,
              messageId: savedDoc._id,
              senderName,
              text: type === 'TEXT' ? (decryptedForBroadcast.message || '').substring(0, 100) : `Mentioned you in a ${type.toLowerCase()}`,
              type
            });
          }
        });
      }


      // 3. FIX #6: Lightweight notifications to other members
      const members = chatMembersCache.get(chatId) || [];
      const chat = await Chat.findById(chatId).select('type members');
      
      members.forEach(async (memberId: string) => {
        if (memberId !== String(senderId)) {
          // Check online status for email reminder (DIRECT only)
          const isMemberOnline = activeUserSockets.has(memberId);
          
          if (chat?.type === 'DIRECT' && !isMemberOnline) {
          /* 
             LEGACY: Old Redis-based email scheduling removed in favor of 
             robust Polling Cron Job (missedChatJob.ts).
          */
          }

          // FIX: Always show decrypted text in notification, never encrypted
          let notifMessage: string;
          if (type === 'TEXT') {
            // Use decrypted broadcast text (server already decrypted it)
            const plainText = (decryptedForBroadcast && decryptedForBroadcast.encrypted === false)
              ? decryptedForBroadcast.message
              : null;
            if (plainText) {
              const stripped = plainText.replace(/<[^>]*>?/gm, '').trim();
              notifMessage = stripped.substring(0, 50) + (stripped.length > 50 ? '...' : '');
            } else {
              // Last resort: try server-side decrypt
              try {
                const plain = decrypt({ content: newMessage.message, iv: newMessage.iv });
                notifMessage = plain ? (plain.substring(0, 50) + (plain.length > 50 ? '...' : '')) : 'Sent a message';
              } catch {
                notifMessage = 'Sent a message';
              }
            }
          } else {
            notifMessage = `Sent ${(type || 'file').toLowerCase()}`;
          }

          io.to(memberId).emit('notification', {
            type: 'message',
            chatId,
            senderId,
            senderName,
            title: `New Message from ${senderName}`,
            message: notifMessage,
            link: `/chats?chatId=${chatId}`
          });

        }
      });
    });

    // ─── Edit message (real-time broadcast) ──────────────────
    socket.on('chat:edit', async (payload: any) => {
      if (!currentUserId) return;
      try {
        const message = await Message.findById(payload.messageId);
        if (!message) return;

        // ONLY sender can edit — use server-verified identity
        if (String(message.senderId) !== String(currentUserId)) {
          socket.emit('chat:error', { message: 'Authorization Breach: Only the sender can modify this transmission.' });
          return;
        }

        io.to(`chat:${payload.chatId}`).emit('chat:message_edited', {
          messageId: payload.messageId,
          chatId: payload.chatId,
          text: payload.text,
          senderId: currentUserId, // Server-verified, not client-supplied
          // E2E: relay encrypted edit fields
          encrypted: payload.encrypted,
          iv: payload.iv,
          encryptedKeys: payload.encryptedKeys
        });
      } catch (e) {
        console.error('[SOCKET] Edit validation failed:', e);
      }
    });

    // ─── Delete message (real-time broadcast) ────────────────
    socket.on('chat:delete', async (payload: { chatId: string; messageId: string; senderId: string }) => {
      if (!currentUserId) return;
      try {
        const message = await Message.findById(payload.messageId);
        const chat = await Chat.findById(payload.chatId);
        if (!message || !chat) return;

        const isSender = String(message.senderId) === String(currentUserId);

        // Direct chat: only sender can delete.
        // Group chat: sender, org admin, and group owner can delete.
        const userObj = await User.findById(currentUserId);
        const membership = userObj?.memberships?.find(m => String(m.organizationId) === String(chat.organizationId));
        const isOrgAdmin = membership?.role === 'ADMIN';
        const isGroupOwner = chat.type === 'GROUP' && String(chat.admin) === String(currentUserId);
        const canDeleteInDirect = chat.type === 'DIRECT' && isSender;
        const canDeleteInGroup = chat.type === 'GROUP' && (isSender || isOrgAdmin || isGroupOwner);

        if (!canDeleteInDirect && !canDeleteInGroup) {
          socket.emit('chat:error', { message: 'Only sender can delete in direct chat. Group delete is allowed for sender/owner/admin.' });
          return;
        }

        // PERMANENT FIX: Actually update the database so it stays deleted after refresh
        await Message.findByIdAndUpdate(payload.messageId, {
          isDeleted: true,
          message: '',
          mediaUrl: null,
          fileName: null,
          fileSize: null
        });

        io.to(`chat:${payload.chatId}`).emit('chat:message_deleted', {
          messageId: payload.messageId,
          chatId: payload.chatId,
          senderId: currentUserId // Server-verified, not client-supplied
        });
      } catch (e) {
        console.error('[SOCKET] Delete validation failed:', e);
      }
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

    const emitCallOngoing = (memberIds: string[], payload: { chatId: string; callId: string; mode?: CallMode; active: boolean; initiatorId?: string }) => {
      memberIds.forEach((memberId) => io.to(memberId).emit('call:ongoing', payload));
      io.to(`chat:${payload.chatId}`).emit('call:ongoing', payload);
    };

    socket.on('call:start', async (payload: { chatId: string; mode?: CallMode }) => {
      if (!currentUserId) {
        socket.emit('call:error', { message: 'Authentication required.' });
        return;
      }
      const chatId = String(payload?.chatId || '');
      if (!chatId) {
        socket.emit('call:error', { message: 'chatId is required.' });
        return;
      }

      const chatMeta = await getChatMetaForCall(chatId);
      if (!chatMeta || !chatMeta.members.includes(currentUserId)) {
        socket.emit('call:error', { message: 'Access denied for this chat call.' });
        return;
      }

      const existingCallId = activeCallByChat.get(chatId);
      if (existingCallId) {
        const existingCall = activeCalls.get(existingCallId);
        if (existingCall && !existingCall.ended && existingCall.expiresAt > Date.now()) {
          socket.emit('call:already_ongoing', {
            callId: existingCall.callId,
            chatId,
            mode: existingCall.mode,
            participants: Array.from(existingCall.participants),
            invitedMembers: existingCall.invitedMembers
          });
          return;
        }
      }

      const callId = generateCallId();
      const mode: CallMode = payload?.mode === 'audio' ? 'audio' : 'video';
      const callerName = currentUserName || 'Unknown User';
      const invitedMembers = chatMeta.members.filter((id) => id !== currentUserId);
      const activeCall: ActiveCall = {
        callId,
        chatId,
        orgId: chatMeta.orgId,
        mode,
        initiatorId: currentUserId,
        participants: new Set([currentUserId]),
        invitedMembers,
        noResponseMembers: new Set(invitedMembers),
        callerName,
        startedLogged: false,
        missedLogged: false,
        createdAt: Date.now(),
        expiresAt: Date.now() + CALL_RING_TIMEOUT_MS,
        ended: false
      };
      activeCalls.set(callId, activeCall);
      activeCallByChat.set(chatId, callId);
      await logCallStarted(chatId, mode, callerName);
      activeCall.startedLogged = true;

      socket.join(`call:${callId}`);
      socket.emit('call:started', {
        callId,
        chatId,
        mode,
        participants: Array.from(activeCall.participants),
        invitedMembers,
        offlineMembers: invitedMembers.filter((id) => !activeUserSockets.has(id))
      });
      emitCallOngoing(chatMeta.members, { chatId, callId, mode, active: true, initiatorId: currentUserId });
      userActiveCall.set(currentUserId, callId);

      invitedMembers.forEach((memberId) => {
        if (userActiveCall.has(memberId)) {
          // If the invited member is already in another call, notify the initiator
          socket.emit('call:member_busy', { 
            userId: memberId, 
            userName: userNameMap.get(memberId) || 'User' 
          });
          return;
        }

        io.to(memberId).emit('call:incoming', {
          callId,
          chatId,
          orgId: chatMeta.orgId,
          mode,
          callerId: currentUserId,
          callerName,
          expiresAt: activeCall.expiresAt
        });
      });

      setTimeout(async () => {
        const staleCall = activeCalls.get(callId);
        if (!staleCall || staleCall.ended) return;

        if (staleCall.participants.size <= 1) {
          staleCall.ended = true;
          activeCalls.delete(callId);
          activeCallByChat.delete(staleCall.chatId);
          io.to(staleCall.initiatorId).emit('call:ended', { callId, chatId: staleCall.chatId, reason: 'no_answer' });
          const staleMembers = Array.from(new Set([staleCall.initiatorId, ...staleCall.invitedMembers]));
          emitCallOngoing(staleMembers, { chatId: staleCall.chatId, callId, active: false, initiatorId: staleCall.initiatorId });
          const unansweredMembers = Array.from(staleCall.noResponseMembers);
          if (!staleCall.missedLogged && unansweredMembers.length > 0) {
            await logMissedCall(staleCall.chatId, unansweredMembers, staleCall.mode, staleCall.callerName);
            staleCall.missedLogged = true;
          }
        }
      }, CALL_RING_TIMEOUT_MS + 500);
    });

    socket.on('call:accept', async (payload: { callId: string }) => {
      if (!currentUserId) return;
      const callId = String(payload?.callId || '');
      const call = activeCalls.get(callId);
      if (!call || call.ended) {
        socket.emit('call:error', { message: 'Call not found or ended.' });
        return;
      }
      if (call.expiresAt < Date.now()) {
        socket.emit('call:error', { message: 'Call request expired.' });
        return;
      }
      if (!call.invitedMembers.includes(currentUserId) && call.initiatorId !== currentUserId) {
        socket.emit('call:error', { message: 'You are not invited to this call.' });
        return;
      }

      call.participants.add(currentUserId);
      call.noResponseMembers.delete(currentUserId);
      userActiveCall.set(currentUserId, callId);
      socket.join(`call:${callId}`);
      socket.emit('call:joined', {
        callId,
        chatId: call.chatId,
        mode: call.mode,
        participants: Array.from(call.participants)
      });
      socket.to(`call:${callId}`).emit('call:participant_joined', {
        callId,
        chatId: call.chatId,
        userId: currentUserId
      });
      const liveMembers = Array.from(new Set([call.initiatorId, ...call.invitedMembers]));
      emitCallOngoing(liveMembers, { chatId: call.chatId, callId, mode: call.mode, active: true, initiatorId: call.initiatorId });
    });

    socket.on('call:decline', (payload: { callId: string; reason?: string }) => {
      if (!currentUserId) return;
      const callId = String(payload?.callId || '');
      const call = activeCalls.get(callId);
      if (!call || call.ended) return;
      if (!call.invitedMembers.includes(currentUserId)) return;
      call.noResponseMembers.delete(currentUserId);

      io.to(call.initiatorId).emit('call:declined', {
        callId,
        chatId: call.chatId,
        userId: currentUserId,
        userName: currentUserName || 'Unknown User',
        reason: payload?.reason || 'declined'
      });

      // If it's a direct call (1 invited member) and they declined, end it for the initiator immediately
      if (call.invitedMembers.length === 1) {
        call.ended = true;
        call.participants.forEach(uid => userActiveCall.delete(uid));
        userActiveCall.delete(call.initiatorId);

        activeCalls.delete(callId);
        activeCallByChat.delete(call.chatId);
        io.to(`call:${callId}`).emit('call:ended', {
          callId,
          chatId: call.chatId,
          endedBy: currentUserId
        });
        const liveMembers = Array.from(new Set([call.initiatorId, ...call.invitedMembers]));
        emitCallOngoing(liveMembers, { chatId: call.chatId, callId, active: false, initiatorId: call.initiatorId });
      }
    });

    socket.on('call:leave', async (payload: { callId: string }) => {
      if (!currentUserId) return;
      const callId = String(payload?.callId || '');
      const call = activeCalls.get(callId);
      if (!call || call.ended) return;

      const isOneOnOne = call.invitedMembers.length === 1;
      const isInitiator = call.initiatorId === currentUserId;

      if (isOneOnOne || isInitiator) {
        call.ended = true;
        call.participants.forEach(uid => userActiveCall.delete(uid));
        userActiveCall.delete(call.initiatorId);

        activeCalls.delete(callId);
        activeCallByChat.delete(call.chatId);
        
        io.to(`call:${callId}`).emit('call:ended', {
          callId,
          chatId: call.chatId,
          endedBy: currentUserId
        });

        const liveMembers = Array.from(new Set([call.initiatorId, ...call.invitedMembers]));
        emitCallOngoing(liveMembers, { chatId: call.chatId, callId, active: false, initiatorId: call.initiatorId });
        const unansweredMembers = Array.from(call.noResponseMembers);
        if (!call.missedLogged && unansweredMembers.length > 0) {
          await logMissedCall(call.chatId, unansweredMembers, call.mode, call.callerName);
          call.missedLogged = true;
        }
        return;
      }

      call.participants.delete(currentUserId);
      userActiveCall.delete(currentUserId);
      socket.leave(`call:${callId}`);
      io.to(`call:${callId}`).emit('call:participant_left', {
        callId,
        chatId: call.chatId,
        userId: currentUserId
      });

      if (call.participants.size === 0) {
        call.ended = true;
        // Remove all participants from active call map
        call.participants.forEach(uid => userActiveCall.delete(uid));
        userActiveCall.delete(call.initiatorId); 

        activeCalls.delete(callId);
        activeCallByChat.delete(call.chatId);
        const liveMembers = Array.from(new Set([call.initiatorId, ...call.invitedMembers]));
        emitCallOngoing(liveMembers, { chatId: call.chatId, callId, active: false, initiatorId: call.initiatorId });
        const unansweredMembers = Array.from(call.noResponseMembers);
        if (!call.missedLogged && unansweredMembers.length > 0) {
          await logMissedCall(call.chatId, unansweredMembers, call.mode, call.callerName);
          call.missedLogged = true;
        }
      }
    });

    socket.on('call:end', async (payload: { callId: string; chatId?: string }) => {
      if (!currentUserId) return;
      const callId = String(payload?.callId || '');
      const call = activeCalls.get(callId);
      if (!call || call.ended) return;
      if (!call.participants.has(currentUserId) && call.initiatorId !== currentUserId) return;

      call.ended = true;
      call.participants.forEach(uid => userActiveCall.delete(uid));
      userActiveCall.delete(call.initiatorId);

      activeCalls.delete(callId);
      activeCallByChat.delete(call.chatId);
      io.to(`call:${callId}`).emit('call:ended', {
        callId,
        chatId: call.chatId,
        endedBy: currentUserId
      });
      const liveMembers = Array.from(new Set([call.initiatorId, ...call.invitedMembers]));
      emitCallOngoing(liveMembers, { chatId: call.chatId, callId, active: false, initiatorId: call.initiatorId });
      const unansweredMembers = Array.from(call.noResponseMembers);
      if (!call.missedLogged && unansweredMembers.length > 0) {
        await logMissedCall(call.chatId, unansweredMembers, call.mode, call.callerName);
        call.missedLogged = true;
      }
    });

    socket.on('webrtc:offer', (payload: { callId: string; targetUserId: string; sdp: any }) => {
      if (!currentUserId) return;
      const call = activeCalls.get(String(payload?.callId || ''));
      if (!call || call.ended) return;
      if (!call.participants.has(currentUserId)) return;
      if (!call.participants.has(String(payload?.targetUserId || ''))) return;
      io.to(String(payload.targetUserId)).emit('webrtc:offer', {
        callId: call.callId,
        chatId: call.chatId,
        fromUserId: currentUserId,
        sdp: payload.sdp
      });
    });

    socket.on('webrtc:answer', (payload: { callId: string; targetUserId: string; sdp: any }) => {
      if (!currentUserId) return;
      const call = activeCalls.get(String(payload?.callId || ''));
      if (!call || call.ended) return;
      if (!call.participants.has(currentUserId)) return;
      if (!call.participants.has(String(payload?.targetUserId || ''))) return;
      io.to(String(payload.targetUserId)).emit('webrtc:answer', {
        callId: call.callId,
        chatId: call.chatId,
        fromUserId: currentUserId,
        sdp: payload.sdp
      });
    });

    socket.on('webrtc:ice-candidate', (payload: { callId: string; targetUserId: string; candidate: any }) => {
      if (!currentUserId) return;
      const call = activeCalls.get(String(payload?.callId || ''));
      if (!call || call.ended) return;
      if (!call.participants.has(currentUserId)) return;
      if (!call.participants.has(String(payload?.targetUserId || ''))) return;
      io.to(String(payload.targetUserId)).emit('webrtc:ice-candidate', {
        callId: call.callId,
        chatId: call.chatId,
        fromUserId: currentUserId,
        candidate: payload.candidate
      });
    });

    socket.on('call:camera_state', (payload: { callId: string; isCameraOn: boolean }) => {
      if (!currentUserId) return;
      const call = activeCalls.get(String(payload?.callId || ''));
      if (!call || call.ended) return;
      if (!call.participants.has(currentUserId)) return;
      socket.to(`call:${call.callId}`).emit('call:camera_state', {
        callId: call.callId,
        userId: currentUserId,
        isCameraOn: !!payload?.isCameraOn
      });
    });



    // ─── FIX #14: Disconnect — full cleanup ─────────────────
    socket.on('disconnect', async () => {
      if (currentUserId) {
        for (const [callId, call] of activeCalls.entries()) {
          if (call.ended || !call.participants.has(currentUserId!)) continue;

          const isOneOnOne = call.invitedMembers.length === 1;
          const isInitiator = call.initiatorId === currentUserId;

          if (isOneOnOne || isInitiator) {
            call.ended = true;
            call.participants.forEach(uid => userActiveCall.delete(uid));
            userActiveCall.delete(call.initiatorId);

            activeCalls.delete(callId);
            activeCallByChat.delete(call.chatId);
            
            io.to(`call:${callId}`).emit('call:ended', {
              callId,
              chatId: call.chatId,
              endedBy: currentUserId
            });

            const disconnectedMembers = Array.from(new Set([call.initiatorId, ...call.invitedMembers]));
            emitCallOngoing(disconnectedMembers, { chatId: call.chatId, callId, active: false, initiatorId: call.initiatorId });
            const unansweredMembers = Array.from(call.noResponseMembers);
            if (!call.missedLogged && unansweredMembers.length > 0) {
              await logMissedCall(call.chatId, unansweredMembers, call.mode, call.callerName);
              call.missedLogged = true;
            }
          } else {
            call.participants.delete(currentUserId!);
            userActiveCall.delete(currentUserId!);

            io.to(`call:${callId}`).emit('call:participant_left', {
              callId,
              chatId: call.chatId,
              userId: currentUserId
            });

            if (call.participants.size === 0) {
              call.ended = true;
              userActiveCall.delete(call.initiatorId);
              activeCalls.delete(callId);
              activeCallByChat.delete(call.chatId);
              const disconnectedMembers = Array.from(new Set([call.initiatorId, ...call.invitedMembers]));
              emitCallOngoing(disconnectedMembers, { chatId: call.chatId, callId, active: false, initiatorId: call.initiatorId });
              const unansweredMembers = Array.from(call.noResponseMembers);
              if (!call.missedLogged && unansweredMembers.length > 0) {
                await logMissedCall(call.chatId, unansweredMembers, call.mode, call.callerName);
                call.missedLogged = true;
              }
            }
          }
        }

        // Only remove from active sockets if this is still the active socket
        if (activeUserSockets.get(currentUserId) === socket.id) {
          activeUserSockets.delete(currentUserId);
          const lastActive = new Date();
          await User.findByIdAndUpdate(currentUserId, { isOnline: false, lastActive });
          io.emit('user:status_change', { userId: currentUserId, isOnline: false, lastActive });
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

          // Also clear timeout
          const timeoutKey = `${chatId}:${currentUserId}`;
          if (typingTimeouts.has(timeoutKey)) {
            clearTimeout(typingTimeouts.get(timeoutKey)!);
            typingTimeouts.delete(timeoutKey);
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
