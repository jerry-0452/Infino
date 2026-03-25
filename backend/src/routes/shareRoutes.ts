import { Router } from 'express';
import { 
  createShareLink, 
  getSharedTicket, 
  shareTicketByEmail, 
  revokeShareLink,
  joinThroughShare
} from '../controllers/shareController';
import { authMiddleware } from '../middlewares/auth';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// Public routes for viewing and joining via share link
router.get('/public/:token', asyncHandler(getSharedTicket));
router.post('/public/:token/join', asyncHandler(joinThroughShare));

// Protected routes for managing shares
router.use(authMiddleware);

router.post('/:id/link', asyncHandler(createShareLink));
router.post('/:id/email', asyncHandler(shareTicketByEmail));
router.delete('/:token', asyncHandler(revokeShareLink));

export default router;
