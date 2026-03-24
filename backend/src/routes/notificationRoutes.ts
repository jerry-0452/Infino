import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import asyncHandler from 'express-async-handler';
import { 
  getUserNotifications, 
  markAsRead, 
  clearNotifications 
} from '../controllers/notificationController';

const router = Router();

router.use(authMiddleware);

router.get('/', asyncHandler(getUserNotifications));
router.patch('/:id/read', asyncHandler(markAsRead));
router.delete('/clear', asyncHandler(clearNotifications));

export default router;
