import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { HTTP_STATUS } from '../constants';
import { sendResponse } from '../utils/response';
import { 
  getUserNotificationsService, 
  markAsReadService, 
  clearAllNotificationsService,
  deleteNotificationService
} from '../services/notificationService';

export const getUserNotifications = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const orgId = req.activeOrgId as string;

  const notifs = await getUserNotificationsService(userId, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Notifications retrieved', notifs);
};

export const markAsRead = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const userId = req.user!.userId;

  const notif = await markAsReadService(id, userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Notification marked as read', notif);
};

export const clearNotifications = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const orgId = req.activeOrgId as string;

  await clearAllNotificationsService(userId, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'All notifications cleared');
};

export const deleteNotification = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const userId = req.user!.userId;

  await deleteNotificationService(id, userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Notification deleted');
};
