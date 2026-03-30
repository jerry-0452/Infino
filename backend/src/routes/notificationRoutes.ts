import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import asyncHandler from 'express-async-handler';
import { 
  getUserNotifications, 
  markAsRead, 
  clearNotifications,
  deleteNotification
} from '../controllers/notificationController';

const router = Router();

router.use(authMiddleware);

router.get('/', asyncHandler(getUserNotifications));
router.patch('/:id/read', asyncHandler(markAsRead));
router.patch('/read-all', asyncHandler(clearNotifications));
router.delete('/clear', asyncHandler(clearNotifications));
router.delete('/:id', asyncHandler(deleteNotification));

export default router;
