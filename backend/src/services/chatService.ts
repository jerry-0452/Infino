import { Chat } from '../models/Chat';
import { Message } from '../models/Message';
import { User } from '../models/User';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

const MAX_GROUP_MEMBERS = 30;
const MAX_WORDS = 5000;
const POPULATE_MEMBERS = 'firstName lastName email avatarUrl memberships';

// ─── HELPERS ────────────────────────────────────────────────
const assertMember = (chat: any, userId: string) => {
  const members = chat.members.map((m: any) => String(m._id || m));
  if (!members.includes(String(userId))) {
    throw new CustomError('Access denied: not a member of this chat', HTTP_STATUS.FORBIDDEN);
  }
};

const assertNotDeletedFor = (chat: any, userId: string) => {
  if (chat.deletedFor?.includes(String(userId))) {
    throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  }
};

// ─── GET CHATS (only chats user is member of, excluding deletedFor) ──
export const getChatsService = async (orgId: string, userId: string) => {
  const { decrypt } = require('../utils/crypto');
  const chats = await Chat.aggregate([
    {
      $match: {
        organizationId: orgId,
        members: userId,
        deletedFor: { $nin: [userId] }
      }
    },
    {
      $lookup: {
        from: 'messages',
        let: { chatIdStr: { $toString: '$_id' } },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$chatId', '$$chatIdStr'] },
                  { $not: { $in: [userId, { $ifNull: ['$deletedFor', []] }] } }
                ]
              }
            }
          },
          { $sort: { createdAt: -1 } },
          {
            $group: {
              _id: null,
              latestVisibleMsg: { $first: '$$ROOT' },
              unreadCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$isDeleted', false] },
                        { $ne: ['$senderId', userId] },
                        { $not: { $in: [userId, { $ifNull: ['$readBy', []] }] } }
                      ]
                    },
                    1,
                    0
                  ]
                }
              }
            }
          }
        ],
        as: 'messageMeta'
      }
    },
    {
      $addFields: {
        _messageMeta: { $arrayElemAt: ['$messageMeta', 0] }
      }
    },
    {
      $addFields: {
        unreadCount: { $ifNull: ['$_messageMeta.unreadCount', 0] },
        latestVisibleMsg: '$_messageMeta.latestVisibleMsg',
        effectiveLastMessageAt: {
          $ifNull: ['$_messageMeta.latestVisibleMsg.createdAt', { $ifNull: ['$lastMessageAt', '$updatedAt'] }]
        }
      }
    },
    { $sort: { effectiveLastMessageAt: -1, updatedAt: -1 } },
    {
      $project: {
        __v: 0,
        messageMeta: 0,
        _messageMeta: 0,
        effectiveLastMessageAt: 0
      }
    }
  ]);

  const chatsWithMembers = await User.populate(chats, { path: 'members', select: POPULATE_MEMBERS });
  const chatsWithCounts = chatsWithMembers.map((chat: any) => {
    const latestVisibleMsg = chat.latestVisibleMsg;
    if (latestVisibleMsg) {
      let previewText = latestVisibleMsg.message;
      if (latestVisibleMsg.encrypted && latestVisibleMsg.iv && !latestVisibleMsg.encryptedKeys) {
        try {
          const decrypted = decrypt({ content: latestVisibleMsg.message, iv: latestVisibleMsg.iv });
          if (decrypted) previewText = decrypted;
        } catch (e) {}
      }

      chat.lastMessage = previewText;
      chat.lastMessageAt = latestVisibleMsg.createdAt;
      chat.lastMessageIv = latestVisibleMsg.iv;
      chat.lastMessageSenderId = latestVisibleMsg.senderId;
      chat.lastMessageEncrypted = !!latestVisibleMsg.encrypted;
      chat.lastMessageEncryptedKeys = latestVisibleMsg.encryptedKeys;
    } else {
      chat.lastMessage = '';
    }

    delete chat.latestVisibleMsg;
    return chat;
  });

  // 3. Deduplicate Direct Chats by member pairs (safety check)
  const seenPairs = new Set<string>();
  const deduplicated = chatsWithCounts.filter((chat: any) => {
    if (chat.type !== 'DIRECT') return true;
    const pairKey = chat.members
      .map((m: any) => String(m._id || m))
      .sort()
      .join(':');
    if (seenPairs.has(pairKey)) return false;
    seenPairs.add(pairKey);
    return true;
  });

  return deduplicated;
};

// ─── CREATE DIRECT CHAT ──────────────────────────────────────
export const createDirectChatService = async (targetUserId: string, creatorId: string, orgId: string) => {
  if (String(targetUserId) === String(creatorId)) {
    throw new CustomError('Cannot chat with yourself', HTTP_STATUS.BAD_REQUEST);
  }

  // Verify target user exists in same org
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) throw new CustomError('User not found', HTTP_STATUS.NOT_FOUND);
  const inOrg = targetUser.memberships?.some((m: any) => String(m.organizationId) === String(orgId));
  if (!inOrg) throw new CustomError('User not in your organization', HTTP_STATUS.FORBIDDEN);

  // Check existing direct chat (re-activate if deletedFor)
  const members = [String(creatorId), String(targetUserId)];
  const existing = await Chat.findOne({
    organizationId: orgId,
    type: 'DIRECT',
    members: { $all: members, $size: 2 }
  });

  if (existing) {
    // Re-activate for this user if they had deleted it
    // Re-activate for this user if they had deleted it
    if (existing.deletedFor?.includes(String(creatorId))) {
      existing.deletedFor = existing.deletedFor.filter((id: string) => id !== String(creatorId));
      await existing.save();
    }

    // Calculate user-specific preview for existing chat
    const latestVisibleMsg = await Message.findOne({
      chatId: String(existing._id),
      deletedFor: { $ne: String(creatorId) }
    }).sort({ createdAt: -1 }).lean();

    const chatObj = existing.toObject() as any;
    if (latestVisibleMsg) {
      chatObj.lastMessage = latestVisibleMsg.message;
      chatObj.lastMessageAt = latestVisibleMsg.createdAt;
      chatObj.lastMessageIv = latestVisibleMsg.iv;
      chatObj.lastMessageSenderId = latestVisibleMsg.senderId;
      chatObj.lastMessageEncrypted = !!latestVisibleMsg.encrypted;
      chatObj.lastMessageEncryptedKeys = latestVisibleMsg.encryptedKeys;
    } else {
      chatObj.lastMessage = '';
    }

    const populated = await User.populate(chatObj, { path: 'members', select: POPULATE_MEMBERS });
    return populated;
  }

  const newChat = await Chat.create({
    organizationId: orgId,
    members,
    type: 'DIRECT',
    createdBy: creatorId,
    deletedFor: []
  });

  return await newChat.populate('members', POPULATE_MEMBERS);
};

// ─── CREATE GROUP CHAT ───────────────────────────────────────
export const createGroupChatService = async (data: any, creatorId: string, orgId: string) => {
  const { name, members, projectId } = data;

  if (!name?.trim()) throw new CustomError('Group name is required', HTTP_STATUS.BAD_REQUEST);

  const allMembers = [...new Set([String(creatorId), ...members.map(String)])];
  if (allMembers.length > MAX_GROUP_MEMBERS) {
    throw new CustomError(`Group cannot exceed ${MAX_GROUP_MEMBERS} members`, HTTP_STATUS.BAD_REQUEST);
  }
  if (allMembers.length < 2) {
    throw new CustomError('Group must have at least 2 members', HTTP_STATUS.BAD_REQUEST);
  }

  // Verify all members are in the org
  const users = await User.find({ _id: { $in: allMembers } });
  for (const uid of allMembers) {
    const u = users.find((usr: any) => String(usr._id) === uid);
    if (!u) throw new CustomError(`User ${uid} not found`, HTTP_STATUS.NOT_FOUND);
    const inOrg = u.memberships?.some((m: any) => String(m.organizationId) === String(orgId));
    if (!inOrg) throw new CustomError(`User ${uid} not in organization`, HTTP_STATUS.FORBIDDEN);
  }

  const newChat = await Chat.create({
    organizationId: orgId,
    members: allMembers,
    type: 'GROUP',
    name: name.trim(),
    projectId: projectId || undefined,
    admin: creatorId,
    createdBy: creatorId,
    deletedFor: []
  });

  return await newChat.populate('members', POPULATE_MEMBERS);
};

// ─── GET MESSAGES (with membership + deletedFor validation) ──
export const getMessagesService = async (chatId: string, userId: string, limit: number = 50, skip: number = 0) => {
  const chat = await Chat.findById(chatId).lean();
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  assertMember(chat, userId);

  const { decrypt } = require('../utils/crypto');
  const messages = await Message.find({
    chatId,
    isDeleted: false,
    deletedFor: { $nin: [userId] }
  })
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit)
  .populate('replyTo')
  .select('-__v')
  .lean({ flattenMaps: true });

  return messages.map((m: any) => {
    // SECURITY: Only decrypt server-side encrypted messages (encryption-at-rest).
    // E2E messages (identified by having `encryptedKeys`) are NEVER touched by the server.
    // They remain encrypted and are decrypted client-side by the recipient's private key.
    if (m.encrypted && m.iv && !m.encryptedKeys) {
      try {
        const decrypted = decrypt({ content: m.message, iv: m.iv });
        if (decrypted) {
          m.message = decrypted;
          m.encrypted = false;
        }
      } catch (e) {
        // Decryption failed — leave message as-is for client to handle
      }
    }
    return m;
  });
};

// ─── DELETE MESSAGE (soft delete - shows "Message deleted") ──
export const deleteMessageService = async (messageId: string, userId: string) => {
  const message = await Message.findById(messageId);
  if (!message) throw new CustomError('Message not found', HTTP_STATUS.NOT_FOUND);
  
  const chat = await Chat.findById(message.chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);

  const isSender = String(message.senderId) === String(userId);
  
  // ADMIN/OWNER Check: Infino Admin or Group Admin
  const user = await User.findById(userId);
  const membership = user?.memberships?.find(m => String(m.organizationId) === String(chat.organizationId));
  const isOrgAdmin = membership?.role === 'ADMIN';
  const canDeleteInDirect = chat.type === 'DIRECT' && isSender;
  const isGroupOwner = chat.type === 'GROUP' && String(chat.admin) === String(userId);
  const canDeleteInGroup = chat.type === 'GROUP' && (isSender || isOrgAdmin || isGroupOwner);

  if (!canDeleteInDirect && !canDeleteInGroup) {
    throw new CustomError('Only the message sender can edit/delete in direct chat. In groups, sender, owner, or admin can delete.', HTTP_STATUS.FORBIDDEN);
  }

  message.isDeleted = true;
  message.message = '';
  message.mediaUrl = undefined;
  await message.save();
  return message;
};

// ─── EDIT MESSAGE (only sender) ─────────────────────────────
export const editMessageService = async (messageId: string, editData: any, userId: string) => {
  const message = await Message.findById(messageId);
  if (!message) throw new CustomError('Message not found', HTTP_STATUS.NOT_FOUND);
  if (String(message.senderId) !== String(userId)) {
    throw new CustomError('Only sender can edit a message', HTTP_STATUS.FORBIDDEN);
  }
  if (message.isDeleted) throw new CustomError('Cannot edit deleted message', HTTP_STATUS.BAD_REQUEST);

  const text = editData.text;

  // Word limit validation (skip for encrypted content)
  if (!editData.encrypted && text) {
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    if (wordCount > MAX_WORDS) {
      throw new CustomError(`Message exceeds ${MAX_WORDS} word limit`, HTTP_STATUS.BAD_REQUEST);
    }
  }

  message.message = text;
  message.isEdited = true;

  // E2E: Update encryption fields if present
  if (editData.encrypted) {
    message.encrypted = true;
    message.iv = editData.iv;
    message.encryptedKeys = editData.encryptedKeys;
  }

  await message.save();
  return message;
};

// ─── DELETE CONVERSATION (per-user, local only — other user keeps it) ──
export const deleteConversationService = async (chatId: string, userId: string) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);

  // User Request #7: Must exit group before deleting from personal end
  if (chat.type === 'GROUP' && chat.members.includes(String(userId) as any)) {
    throw new CustomError('Security Protocol: You must "Exit" the group before removing it from your chat list.', HTTP_STATUS.FORBIDDEN);
  }

  // Add userId to deletedFor on chat
  if (!chat.deletedFor.includes(String(userId))) {
    chat.deletedFor.push(String(userId));
    await chat.save();
  }

  // Mark all messages as deletedFor this user
  await Message.updateMany(
    { chatId, deletedFor: { $nin: [userId] } },
    { $push: { deletedFor: userId } }
  );

  return { success: true };
};

// ─── GROUP: UPDATE (Rename, etc.) ────────────────────────────
export const updateChatService = async (chatId: string, data: Partial<{ name: string, avatar: string }>, userId: string) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  if (chat.type !== 'GROUP') throw new CustomError('Only group chats can be updated', HTTP_STATUS.BAD_REQUEST);

  // Allow both Admin AND Creator to update
  const isAdminOrCreator = String(chat.admin) === String(userId) || String(chat.createdBy) === String(userId);
  if (!isAdminOrCreator) {
    throw new CustomError('Access denied: Only Admin or Group Creator can rename the group', HTTP_STATUS.FORBIDDEN);
  }

  if (data.name) chat.name = data.name.trim();
  if (data.avatar) chat.avatar = data.avatar;

  await chat.save();
  return await chat.populate('members', POPULATE_MEMBERS);
};

// ─── GROUP: ADD MEMBERS ─────────────────────────────────────
export const addGroupMembersService = async (chatId: string, memberIds: string[], userId: string, orgId: string) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  if (chat.type !== 'GROUP') throw new CustomError('Not a group chat', HTTP_STATUS.BAD_REQUEST);

  // Identify Org Admin
  const user = await User.findById(userId);
  const membership = user?.memberships?.find(m => String(m.organizationId) === String(orgId));
  const isOrgAdmin = membership?.role === 'ADMIN';
  const isOwner = String(chat.admin) === String(userId);

  // Permission check: Only Org Admin or Group Owner
  if (!isOrgAdmin && !isOwner) {
    throw new CustomError('Access denied: Only Org Admin or Group Owner can add members', HTTP_STATUS.FORBIDDEN);
  }

  const newMembers = memberIds.filter((id: string) => !chat.members.includes(id));
  if (chat.members.length + newMembers.length > MAX_GROUP_MEMBERS) {
    throw new CustomError(`Group cannot exceed ${MAX_GROUP_MEMBERS} members`, HTTP_STATUS.BAD_REQUEST);
  }

  // Verify new members are in org
  for (const mid of newMembers) {
    const u = await User.findById(mid);
    if (!u) throw new CustomError(`User ${mid} not found`, HTTP_STATUS.NOT_FOUND);
    const inOrg = u.memberships?.some((m: any) => String(m.organizationId) === String(orgId));
    if (!inOrg) throw new CustomError(`User ${mid} not in organization`, HTTP_STATUS.FORBIDDEN);
  }

  chat.members.push(...newMembers);
  // Remove from deletedFor if re-added
  chat.deletedFor = chat.deletedFor.filter((id: string) => !newMembers.includes(id));
  await chat.save();

  return await chat.populate('members', POPULATE_MEMBERS);
};

// ─── GROUP: REMOVE MEMBER ───────────────────────────────────
export const removeGroupMemberService = async (chatId: string, targetId: string, userId: string) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  if (chat.type !== 'GROUP') throw new CustomError('Not a group chat', HTTP_STATUS.BAD_REQUEST);

  // Identify Org Admin
  const user = await User.findById(userId);
  const membership = user?.memberships?.find(m => String(m.organizationId) === String(chat.organizationId));
  const isOrgAdmin = membership?.role === 'ADMIN';
  const isGroupOwner = String(chat.admin) === String(userId);

  // Permission check: Only Org Admin or Group Owner
  if (!isOrgAdmin && !isGroupOwner) {
    throw new CustomError('Access denied: Only Org Admin or Group Owner can manage members', HTTP_STATUS.FORBIDDEN);
  }

  // Protection Rules:
  const targetUser = await User.findById(targetId);
  const targetMembership = targetUser?.memberships?.find(m => String(m.organizationId) === String(chat.organizationId));
  const targetIsOrgAdmin = targetMembership?.role === 'ADMIN';

  // 1. Group Owner cannot remove an Org Admin
  if (isGroupOwner && !isOrgAdmin && targetIsOrgAdmin) {
    throw new CustomError('Hierarchy Violation: A group owner cannot remove an organization administrator.', HTTP_STATUS.FORBIDDEN);
  }

  // 2. Org Admin can remove Group Owner, BUT ownership must be transferred first (so targetId cannot be chat.admin)
  if (String(targetId) === String(chat.admin)) {
    throw new CustomError('Ownership Lockdown: Cannot remove the current owner. Please transfer group ownership to another member first.', HTTP_STATUS.BAD_REQUEST);
  }

  // Preserve the Creator if they are NOT the admin? User says creator is owner.
  // In our model, 'admin' is the active owner. 'createdBy' is just a log.
  
  chat.members = chat.members.filter((m: string) => String(m) !== String(targetId));
  await chat.save();

  return await chat.populate('members', POPULATE_MEMBERS);
};


// ─── GROUP: EXIT ────────────────────────────────────────────
export const exitGroupService = async (chatId: string, userId: string) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  if (chat.type !== 'GROUP') throw new CustomError('Not a group chat', HTTP_STATUS.BAD_REQUEST);
  assertMember(chat, userId);

  // If admin is leaving, transfer to next member
  if (String(chat.admin) === String(userId)) {
    const remaining = chat.members.filter((m: string) => String(m) !== String(userId));
    if (remaining.length > 0) {
      chat.admin = remaining[0];
    }
  }

  chat.members = chat.members.filter((m: string) => String(m) !== String(userId));

  // If no members left, delete the chat entirely
  if (chat.members.length === 0) {
    await Chat.findByIdAndDelete(chatId);
    await Message.deleteMany({ chatId });
    return { deleted: true };
  }

  await chat.save();
  return await chat.populate('members', POPULATE_MEMBERS);
};

// ─── GROUP: TRANSFER ADMIN (OWNER) ──────────────────────────
export const transferAdminService = async (chatId: string, newAdminId: string, userId: string) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  if (chat.type !== 'GROUP') throw new CustomError('Not a group chat', HTTP_STATUS.BAD_REQUEST);

  // Identify Org Admin
  const user = await User.findById(userId);
  const membership = user?.memberships?.find(m => String(m.organizationId) === String(chat.organizationId));
  const isOrgAdmin = membership?.role === 'ADMIN';
  const isCurrentOwner = String(chat.admin) === String(userId);

  if (!isOrgAdmin && !isCurrentOwner) {
    throw new CustomError('Access denied: Only Org Admin or current Group Owner can transfer ownership', HTTP_STATUS.FORBIDDEN);
  }

  if (!chat.members.map(String).includes(String(newAdminId))) {
    throw new CustomError('New owner must be a member of this group', HTTP_STATUS.BAD_REQUEST);
  }

  chat.admin = newAdminId;
  await chat.save();

  return await chat.populate('members', POPULATE_MEMBERS);
};

// ─── GROUP: DELETE ──────────────────────────────────────────
export const deleteGroupService = async (chatId: string, userId: string) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  if (chat.type !== 'GROUP') throw new CustomError('Not a group chat', HTTP_STATUS.BAD_REQUEST);

  // Identify Org Admin
  const user = await User.findById(userId);
  const membership = user?.memberships?.find(m => String(m.organizationId) === String(chat.organizationId));
  const isOrgAdmin = membership?.role === 'ADMIN';
  const isOwner = String(chat.admin) === String(userId);

  if (!isOrgAdmin && !isOwner) {
    throw new CustomError('Only Group Owner or Org Admin can delete the group', HTTP_STATUS.FORBIDDEN);
  }

  // User Request: "ek member group koo tub tak delete nhi kar skta hh jab tak voo usma active hh"
  // This implies if they are still a member, they can't delete? 
  // Let's enforce that for the Owner, they must EXIT first if there are other members.
  // BUT if they are the last one, they are technically still 'active'.
  // We'll interpret this as: You can only delete if you are the ONLY member left.
  if (chat.members.length > 1) {
    throw new CustomError('Integrity Check: Group is still active. Remove all members or exit yourself first before attempting deletion.', HTTP_STATUS.BAD_REQUEST);
  }

  await Chat.findByIdAndDelete(chatId);
  await Message.deleteMany({ chatId });

  return { success: true };
};

// ─── GET CHAT BY ID (with membership validation) ────────────
export const getChatByIdService = async (chatId: string, userId: string) => {
  const chat = await Chat.findById(chatId).populate('members', POPULATE_MEMBERS);
  if (!chat) throw new CustomError('Chat not found', HTTP_STATUS.NOT_FOUND);
  assertMember(chat, userId);
  assertNotDeletedFor(chat, userId);
  return chat;
};

// ─── CLEANUP: Delete messages older than 30 days from MongoDB ──
export const cleanupOldMessagesService = async () => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const result = await Message.deleteMany({ createdAt: { $lt: thirtyDaysAgo } });
  return result.deletedCount;
};

// ─── TOGGLE MUTE ────────────────────────────────────────────
export const toggleMuteChatService = async (chatId: string, userId: string) => {
  const user = await User.findById(userId);
  if (!user) throw new CustomError('User not found', HTTP_STATUS.NOT_FOUND);

  if (!user.preferences) {
    (user as any).preferences = { theme: 'light', language: 'en', notifications: true, mutedChats: [] };
  }
  if (!user.preferences.mutedChats) user.preferences.mutedChats = [];

  const isMuted = user.preferences.mutedChats.includes(chatId);
  if (isMuted) {
    user.preferences.mutedChats = user.preferences.mutedChats.filter((id: string) => id !== chatId);
  } else {
    user.preferences.mutedChats.push(chatId);
  }

  await user.save();
  return { isMuted: !isMuted };
};
