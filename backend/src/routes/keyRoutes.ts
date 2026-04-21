import express from 'express';
import { authMiddleware as protect } from '../middlewares/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { User } from '../models/User';
import { Chat } from '../models/Chat';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

const router = express.Router();

// ─── Store/update E2EE sync keys for current user ────────────────
router.put('/sync-keys', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const { publicKey, encryptedPrivateKey, privateKey, chatKeySalt } = req.body;
  
  // Accept either raw privateKey (new architecture) or encryptedPrivateKey (legacy)
  const keyToStore = privateKey || encryptedPrivateKey;
  
  if (!publicKey || !keyToStore) {
    throw new CustomError('Incomplete E2E sync data', HTTP_STATUS.BAD_REQUEST);
  }

  await User.findByIdAndUpdate(userId, { 
    publicKey, 
    privateKey: keyToStore,
    encryptedPrivateKey: keyToStore, 
    chatKeySalt: chatKeySalt || 'server-managed'
  });
  
  res.json({ success: true, message: 'E2E keys synchronized to server' });
}));

// ─── Store/update public key (legacy/fallback) ───────────────────
router.put('/public-key', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const { publicKey } = req.body;
  if (!publicKey || typeof publicKey !== 'string') {
    throw new CustomError('publicKey is required', HTTP_STATUS.BAD_REQUEST);
  }
  await User.findByIdAndUpdate(userId, { publicKey });
  res.json({ success: true });
}));

// ─── Get public key for a specific user ─────────────────────────
router.get('/public-key/:userId', protect, asyncHandler(async (req: any, res: any) => {
  const user = await User.findById(req.params.userId).select('publicKey firstName lastName');
  if (!user) throw new CustomError('User not found', HTTP_STATUS.NOT_FOUND);
  res.json({ success: true, data: { userId: user._id, publicKey: user.publicKey, firstName: user.firstName, lastName: user.lastName } });
}));

// ─── Get public keys for multiple users (batch) ────────────────
router.post('/public-keys', protect, asyncHandler(async (req: any, res: any) => {
  const { userIds } = req.body;
  if (!Array.isArray(userIds) || userIds.length === 0) {
    throw new CustomError('userIds array is required', HTTP_STATUS.BAD_REQUEST);
  }
  const users = await User.find({ _id: { $in: userIds } }).select('publicKey firstName lastName');
  const keys = users.map(u => ({ userId: u._id, publicKey: (u as any).publicKey, firstName: u.firstName, lastName: u.lastName }));
  res.json({ success: true, data: keys });
}));

// ─── Store encrypted group keys for a chat ──────────────────────
// Body: { encryptedKeys: { [userId]: encryptedAESKey } }
router.put('/group-keys/:chatId', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const { encryptedKeys } = req.body;
  if (!encryptedKeys || typeof encryptedKeys !== 'object') {
    throw new CustomError('encryptedKeys object is required', HTTP_STATUS.BAD_REQUEST);
  }

  const chat = await Chat.findById(req.params.chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  if (chat.type !== 'GROUP') throw new CustomError('Not a group chat', HTTP_STATUS.BAD_REQUEST);

  const members = chat.members.map((m: any) => String(m));
  if (!members.includes(String(userId))) {
    throw new CustomError('Not a member of this chat', HTTP_STATUS.FORBIDDEN);
  }

  // Only admin can set/rotate group keys
  if (String(chat.admin) !== String(userId)) {
    throw new CustomError('Only admin can manage group keys', HTTP_STATUS.FORBIDDEN);
  }

  // Store encrypted keys in the chat document
  const keyMap = new Map<string, string>();
  for (const [uid, encKey] of Object.entries(encryptedKeys)) {
    if (members.includes(uid)) {
      keyMap.set(uid, encKey as string);
    }
  }

  chat.encryptedGroupKeys = keyMap;
  chat.groupKeyVersion = (chat.groupKeyVersion || 0) + 1;
  await chat.save();

  res.json({ success: true, data: { groupKeyVersion: chat.groupKeyVersion } });
}));

// ─── Get my encrypted group key for a chat ──────────────────────
router.get('/group-key/:chatId', protect, asyncHandler(async (req: any, res: any) => {
  const userId = req.user?.userId || req.user?._id;
  const chat = await Chat.findById(req.params.chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);

  const members = chat.members.map((m: any) => String(m));
  if (!members.includes(String(userId))) {
    throw new CustomError('Not a member of this chat', HTTP_STATUS.FORBIDDEN);
  }

  const encryptedKey = chat.encryptedGroupKeys?.get(String(userId)) || null;
  res.json({
    success: true,
    data: {
      encryptedKey,
      groupKeyVersion: chat.groupKeyVersion || 0
    }
  });
}));

export default router;
