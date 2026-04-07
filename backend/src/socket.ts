import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';
import { Message } from './models/Message';
import { Chat } from './models/Chat';

export let io: Server;

// Batching Buffer (Core Requirement #3, #10)
let messageBuffer: any[] = [];
const FLUSH_INTERVAL = 3000; // Consistent 3s batching
const typingUsers = new Map<string, Set<string>>(); // ChatId -> Set of UserNames

// Cache for Chat Members to avoid DB hits on every message
const chatMembersCache = new Map<string, string[]>();

// Rate Limiting (Core Requirement #10)
const userMessageCounts = new Map<string, number>();

export const initSocket = (server: HttpServer) => {
  io = new Server(server, {
    cors: {
      origin: '*', // Adjust for production
      methods: ['GET', 'POST']
    }
  });

  // Periodic Batch Insert (Reduces MongoDB Atlas Free Tier load)
  setInterval(async () => {
    if (messageBuffer.length === 0) return;
    
    const batch = [...messageBuffer];
    messageBuffer = [];
    
    try {
      await Message.insertMany(batch);
      
      const chatIds = [...new Set(batch.map(m => m.chatId))];
      for (const cid of chatIds) {
        const latest = batch.filter(m => String(m.chatId) === String(cid)).sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
        await Chat.findByIdAndUpdate(cid, { 
          lastMessage: latest.message,
          updatedAt: new Date() 
        });
      }
    } catch (err) {
      console.error('Batch message insert failed:', err);
    }
  }, FLUSH_INTERVAL);

  // Clear rate limits every second
  setInterval(() => userMessageCounts.clear(), 1000);

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('join', (userId: string) => {
      socket.join(userId);
      console.log(`Socket ${socket.id} joined personal room: ${userId}`);
    });

    socket.on('join-org', (orgId: string) => {
      socket.join(orgId);
    });

    // Chat Room Handling
    socket.on('chat:join', async (chatId: string) => {
      socket.join(`chat:${chatId}`);
      
      // Cache members if not already cached
      if (!chatMembersCache.has(chatId)) {
        try {
          const chat = await Chat.findById(chatId).select('members');
          if (chat) chatMembersCache.set(chatId, chat.members.map(m => String(m)));
        } catch (err) {}
      }
    });

    socket.on('chat:typing_start', ({ chatId, userName }: { chatId: string, userName: string }) => {
      if (!typingUsers.has(chatId)) typingUsers.set(chatId, new Set());
      typingUsers.get(chatId)?.add(userName);
      io.to(`chat:${chatId}`).emit('chat:typing_update', Array.from(typingUsers.get(chatId) || []));
    });

    socket.on('chat:typing_stop', ({ chatId, userName }: { chatId: string, userName: string }) => {
      typingUsers.get(chatId)?.delete(userName);
      io.to(`chat:${chatId}`).emit('chat:typing_update', Array.from(typingUsers.get(chatId) || []));
    });

    socket.on('chat:send', async (payload: any) => {
      const { chatId, senderId, senderName, message, type, mediaUrl, tags, links, replyTo, tempId } = payload;
      
      // Rate Limiting Check (Core Requirement #10)
      const count = userMessageCounts.get(senderId) || 0;
      if (count > 5) {
        socket.emit('error', { message: 'Too many messages. Please wait.' });
        return;
      }
      userMessageCounts.set(senderId, count + 1);

      const newMessage = {
        chatId,
        senderId,
        senderName,
        message,
        type: type || 'TEXT',
        mediaUrl,
        tags,
        links,
        replyTo,
        createdAt: new Date(),
        tempId
      };

      // 1. Broadcast Instantly to Chat Room (Core Requirement #1, #2)
      io.to(`chat:${chatId}`).emit('chat:message', newMessage);

      // 2. Add to Buffer for Batching (Core Requirement #3, #10)
      messageBuffer.push(newMessage);

      // 3. Lightweight Notifications to Members (Core Requirement #7)
      const members = chatMembersCache.get(chatId) || [];
      members.forEach((memberId: string) => {
        if (memberId !== String(senderId)) {
          // Send to personal room
          io.to(memberId).emit('notification', {
            type: 'message',
            chatId,
            senderId,
            senderName,
            text: type === 'TEXT' ? (message.substring(0, 50) + (message.length > 50 ? '...' : '')) : `Sent an ${type.toLowerCase()}`
          });
        }
      });
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });

  return io;
};
