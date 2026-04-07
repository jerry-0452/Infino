import { Chat } from '../models/Chat';
import { Message } from '../models/Message';
import { User } from '../models/User';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

export const getChatsService = async (orgId: string, userId: string) => {
  return await Chat.find({
    organizationId: orgId,
    members: { $in: [userId] }
  })
  .populate('members', 'firstName lastName email avatar')
  .sort({ updatedAt: -1 });
};

export const createChatService = async (data: any, creatorId: string, orgId: string) => {
  const { members, type, name, projectId } = data;
  
  // For DIRECT chats, check if one already exists between these 2 users
  if (type === 'DIRECT' && members.length === 2) {
    const existing = await Chat.findOne({
      organizationId: orgId,
      type: 'DIRECT',
      members: { $all: members }
    }).populate('members', 'firstName lastName email avatar');
    
    if (existing) return existing;
  }

  const newChat = await Chat.create({
    organizationId: orgId,
    members,
    type,
    name,
    projectId,
    createdBy: creatorId
  });

  return await newChat.populate('members', 'firstName lastName email avatar');
};

export const getMessagesService = async (chatId: string, limit: number = 50, skip: number = 0) => {
  return await Message.find({ chatId, isDeleted: false })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('replyTo');
};

export const deleteMessageService = async (messageId: string, userId: string) => {
  const message = await Message.findById(messageId);
  if (!message) throw new CustomError('Message not found', HTTP_STATUS.NOT_FOUND);
  if (String(message.senderId) !== String(userId)) throw new CustomError('Unauthorized', HTTP_STATUS.FORBIDDEN);
  
  message.isDeleted = true;
  await message.save();
  return message;
};

export const editMessageService = async (messageId: string, text: string, userId: string) => {
  const message = await Message.findById(messageId);
  if (!message) throw new CustomError('Message not found', HTTP_STATUS.NOT_FOUND);
  if (String(message.senderId) !== String(userId)) throw new CustomError('Unauthorized', HTTP_STATUS.FORBIDDEN);
  
  message.message = text;
  message.isEdited = true;
  await message.save();
  return message;
};
