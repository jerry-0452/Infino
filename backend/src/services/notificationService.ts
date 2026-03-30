import { Notification } from '../models/Notification';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

export const getUserNotificationsService = async (userId: string, orgId: string) => {
  return await Notification.find({ recipientId: userId, organizationId: orgId }).sort({ createdAt: -1 }).limit(100);
};

export const markAsReadService = async (notifId: string, userId: string) => {
  const notif = await Notification.findOne({ _id: notifId, recipientId: userId });
  if (!notif) throw new CustomError('Notification not found', HTTP_STATUS.NOT_FOUND);

  notif.isRead = true;
  await notif.save();
  return notif;
};

export const clearAllNotificationsService = async (userId: string, orgId: string) => {
  return await Notification.updateMany({ recipientId: userId, organizationId: orgId, isRead: false }, { isRead: true });
};

export const deleteNotificationService = async (notifId: string, userId: string) => {
  const notif = await Notification.findOneAndDelete({ _id: notifId, recipientId: userId });
  if (!notif) throw new CustomError('Notification not found', HTTP_STATUS.NOT_FOUND);
  return notif;
};
