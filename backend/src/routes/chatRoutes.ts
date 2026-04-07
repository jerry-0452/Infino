import express from 'express';
import * as chatService from '../services/chatService';
import { authMiddleware as protect } from '../middlewares/auth';

const router = express.Router();

router.get('/', protect, async (req: any, res) => {
  const orgId = req.query.organizationId;
  const chats = await chatService.getChatsService(orgId, req.user._id);
  res.json({ success: true, data: chats });
});

router.post('/', protect, async (req: any, res) => {
  const orgId = req.query.organizationId;
  const chat = await chatService.createChatService(req.body, req.user._id, orgId);
  res.json({ success: true, data: chat });
});

router.get('/:chatId/messages', protect, async (req: any, res) => {
  const { limit, skip } = req.query;
  const messages = await chatService.getMessagesService(req.params.chatId, Number(limit), Number(skip));
  res.json({ success: true, data: messages });
});

router.delete('/messages/:messageId', protect, async (req: any, res) => {
  const result = await chatService.deleteMessageService(req.params.messageId, req.user._id);
  res.json({ success: true, data: result });
});

router.patch('/messages/:messageId', protect, async (req: any, res) => {
  const result = await chatService.editMessageService(req.params.messageId, req.body.text, req.user._id);
  res.json({ success: true, data: result });
});

export default router;
