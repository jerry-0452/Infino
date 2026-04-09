import { Router } from 'express';
import { updateProfile, updatePassword, updateAvatar, updateStatus } from '../controllers/userController';
import { asyncHandler } from '../utils/asyncHandler';
import { authMiddleware } from '../middlewares/auth';

const router = Router();

router.patch('/profile', authMiddleware, asyncHandler(updateProfile));
router.patch('/password', authMiddleware, asyncHandler(updatePassword));
router.patch('/avatar', authMiddleware, asyncHandler(updateAvatar));
router.patch('/status', authMiddleware, asyncHandler(updateStatus));

export default router;
