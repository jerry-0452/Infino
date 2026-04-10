import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import * as chatService from '../services/chatService';
import { authMiddleware as protect } from '../middlewares/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { removeUserFromChatRoom, invalidateChatCache } from '../socket';

const router = express.Router();

// ─── File Upload Config (5MB max, images/videos/pdfs/gifs) ──
const chatUploadDir = path.join(process.cwd(), 'uploads', 'chat');
if (!fs.existsSync(chatUploadDir)) fs.mkdirSync(chatUploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, chatUploadDir),
  filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`)
});

const chatUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
      'video/mp4', 'video/webm', 'video/quicktime',
      'application/pdf'
    ];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('File type not allowed. Max 5MB. Supported: images, videos, PDFs, GIFs'));
  }
});

// ─── GET all chats for current user ──────────────────────────
router.get('/', protect, asyncHandler(async (req: any, res: any) => {
  const orgId = req.activeOrgId || req.query.organizationId;
  const userId = req.user?.userId || req.user?._id;
  const chats = await chatService.getChatsService(orgId, userId);
  res.json({ success: true, data: chats });
}));

// ─── GET single chat by ID ──────────────────────────────────
router.get('/:chatId', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const chat = await chatService.getChatByIdService(req.params.chatId, userId);
  res.json({ success: true, data: chat });
}));

// ─── CREATE direct chat ─────────────────────────────────────
router.post('/direct', protect, asyncHandler(async (req: any, res: any) => {
  const orgId = req.activeOrgId || req.query.organizationId;
  const userId = req.user?.userId || req.user?._id;
  const chat = await chatService.createDirectChatService(req.body.targetUserId, userId, orgId);
  res.json({ success: true, data: chat });
}));

// ─── CREATE group chat ──────────────────────────────────────
router.post('/group', protect, asyncHandler(async (req: any, res: any) => {
  const orgId = req.activeOrgId || req.query.organizationId;
  const userId = req.user?.userId || req.user?._id;
  const chat = await chatService.createGroupChatService(req.body, userId, orgId);
  res.json({ success: true, data: chat });
}));

// ─── UPDATE group chat (Rename, etc.) ───────────────────────
router.patch('/:chatId', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const chat = await chatService.updateChatService(req.params.chatId, req.body, userId);
  res.json({ success: true, data: chat });
}));


// ─── GET messages for a chat ────────────────────────────────
router.get('/:chatId/messages', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const { limit, skip } = req.query;
  const messages = await chatService.getMessagesService(req.params.chatId, userId, Number(limit) || 50, Number(skip) || 0);
  res.json({ success: true, data: messages });
}));

// ─── EDIT message ───────────────────────────────────────────
router.patch('/messages/:messageId', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const result = await chatService.editMessageService(req.params.messageId, req.body, userId);
  res.json({ success: true, data: result });
}));

// ─── DELETE message (soft delete) ───────────────────────────
router.delete('/messages/:messageId', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const result = await chatService.deleteMessageService(req.params.messageId, userId);
  res.json({ success: true, data: result });
}));

// ─── DELETE entire conversation (per-user) ──────────────────
router.delete('/:chatId/conversation', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const result = await chatService.deleteConversationService(req.params.chatId, userId);
  res.json({ success: true, data: result });
}));

// ─── TOGGLE MUTE ────────────────────────────────────────────
router.post('/:chatId/toggle-mute', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const result = await chatService.toggleMuteChatService(req.params.chatId, userId);
  res.json({ success: true, data: result });
}));

// ─── GROUP: Add members ─────────────────────────────────────
router.post('/:chatId/members', protect, asyncHandler(async (req: any, res: any) => {
  const orgId = req.activeOrgId || req.query.organizationId;
  const userId = req.user?.userId || req.user?._id;
  const chat = await chatService.addGroupMembersService(req.params.chatId, req.body.memberIds, userId, orgId);
  res.json({ success: true, data: chat });
}));

// ─── GROUP: Remove member ───────────────────────────────────
router.delete('/:chatId/members/:targetId', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const chat = await chatService.removeGroupMemberService(req.params.chatId, req.params.targetId, userId);
  // FIX #11: Remove the target user from the socket room immediately
  removeUserFromChatRoom(req.params.targetId, req.params.chatId);
  invalidateChatCache(req.params.chatId);
  res.json({ success: true, data: chat });
}));

// ─── GROUP: Exit ────────────────────────────────────────────
router.post('/:chatId/exit', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const result = await chatService.exitGroupService(req.params.chatId, userId);
  // FIX #11: Remove the exiting user from the socket room immediately
  removeUserFromChatRoom(userId, req.params.chatId);
  invalidateChatCache(req.params.chatId);
  res.json({ success: true, data: result });
}));

// ─── GROUP: Transfer admin ──────────────────────────────────
router.patch('/:chatId/admin', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const chat = await chatService.transferAdminService(req.params.chatId, req.body.newAdminId, userId);
  res.json({ success: true, data: chat });
}));

// ─── GROUP: Delete group ────────────────────────────────────
router.delete('/:chatId/group', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const result = await chatService.deleteGroupService(req.params.chatId, userId);
  res.json({ success: true, data: result });
}));

// ─── UPLOAD chat attachment ─────────────────────────────────
router.post('/upload', protect, chatUpload.single('file'), asyncHandler(async (req: any, res: any) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  const fileUrl = `/uploads/chat/${req.file.filename}`;
  res.json({
    success: true,
    data: {
      url: fileUrl,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype
    }
  });
}));

export default router;
