import { Comment } from '../models/Collaboration';
import { Ticket } from '../models/Ticket';
import { Notification } from '../models/Notification';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { io } from '../socket';

export const addCommentService = async (data: { ticketId: string, userId: string, content: string, mentions?: string[] }, orgId: string) => {
  const ticket = await Ticket.findOne({ _id: data.ticketId, organizationId: orgId });
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const comment = await Comment.create(data);

  // Trigger Notifications for mentions
  if (data.mentions && data.mentions.length > 0) {
    const notifications = await Promise.all(data.mentions.map(mentionId => 
      Notification.create({
        recipientId: mentionId,
        senderId: data.userId,
        organizationId: orgId,
        projectId: ticket.projectId,
        ticketId: ticket._id,
        type: 'MENTION',
        title: 'New Mention',
        message: 'You were mentioned in a comment',
        isRead: false,
      })
    ));

    // Emit live notifications via Socket.io
    notifications.forEach(notif => {
       if (io) io.to(notif.recipientId.toString()).emit('notification', notif);
    });
  }

  ticket.activityCount += 1;
  await ticket.save();

  return comment;
};

export const getTicketCommentsService = async (ticketId: string, orgId: string) => {
  return await Comment.find({ ticketId }).populate('userId', 'firstName lastName email').sort({ createdAt: -1 });
};

export const deleteCommentService = async (commentId: string, userId: string) => {
  const comment = await Comment.findById(commentId);
  if (!comment) throw new CustomError('Comment not found', HTTP_STATUS.NOT_FOUND);

  if (comment.userId.toString() !== userId) {
    throw new CustomError('Unauthorized to delete this comment', HTTP_STATUS.FORBIDDEN);
  }

  await Comment.findByIdAndDelete(commentId);
  return true;
};
