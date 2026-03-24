import { Router } from 'express';
import { 
  createShareLink, 
  getSharedTicket, 
  shareTicketByEmail, 
  revokeShareLink 
} from '../controllers/shareController';
import { authMiddleware } from '../middlewares/auth';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// Public route for viewing shared ticket
router.get('/public/:token', asyncHandler(getSharedTicket));

// Protected routes for managing shares
router.use(authMiddleware);

router.post('/:id/link', asyncHandler(createShareLink));
router.post('/:id/email', asyncHandler(shareTicketByEmail));
router.delete('/:token', asyncHandler(revokeShareLink));

export default router;
