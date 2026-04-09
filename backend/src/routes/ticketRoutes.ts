import { Router } from 'express';
import { 
  createTicket, 
  getTickets, 
  getTicketDetails,
  updateTicket, 
  updateTicketStatus,
  deleteTicket,
  getDeletedTickets,
  restoreTicket,
  permanentlyDeleteTicket,
  addChecklistItem,
  updateChecklistItem,
  toggleChecklistItem,
  deleteChecklistItem,
  reorderChecklist,
  reorderTicketsInColumn,
  getCalendarTickets,
  assignUsers,
  addComment,
  deleteComment,
  reopenTicket,
  closeTicket,
  getTicketActivity
} from '../controllers/ticketController';
import { asyncHandler } from '../utils/asyncHandler';
import { authMiddleware } from '../middlewares/auth';
import { memberAndAdmin, adminOnly } from '../middlewares/rbac';

const router = Router();

router.use(authMiddleware);

router.post('/', memberAndAdmin, asyncHandler(createTicket));
router.get('/', asyncHandler(getTickets));
router.get('/deleted/list', asyncHandler(getDeletedTickets));
router.get('/calendar', asyncHandler(getCalendarTickets));
router.get('/:id', asyncHandler(getTicketDetails));
router.put('/:id', memberAndAdmin, asyncHandler(updateTicket));
router.put('/:id/status', memberAndAdmin, asyncHandler(updateTicketStatus));
router.patch('/:id/move', memberAndAdmin, asyncHandler(updateTicketStatus));
router.put('/:id/assign', memberAndAdmin, asyncHandler(assignUsers));
router.delete('/:id', memberAndAdmin, asyncHandler(deleteTicket));
router.post('/:id/reopen', memberAndAdmin, asyncHandler(reopenTicket));
router.post('/:id/close', memberAndAdmin, asyncHandler(closeTicket));
router.post('/:id/restore', memberAndAdmin, asyncHandler(restoreTicket));
router.get('/:id/activity', asyncHandler(getTicketActivity));
router.delete('/:id/permanent', adminOnly, asyncHandler(permanentlyDeleteTicket));

// Ticket reorder within column (must be before /:id routes)
router.patch('/columns/:columnId/reorder', memberAndAdmin, asyncHandler(reorderTicketsInColumn));

// Checklist
router.patch('/:id/checklist/reorder', memberAndAdmin, asyncHandler(reorderChecklist));
router.post('/:id/checklist', memberAndAdmin, asyncHandler(addChecklistItem));
router.put('/:id/checklist/:itemId', memberAndAdmin, asyncHandler(updateChecklistItem));
router.patch('/:id/checklist/:itemId/toggle', memberAndAdmin, asyncHandler(toggleChecklistItem));
router.delete('/:id/checklist/:itemId', memberAndAdmin, asyncHandler(deleteChecklistItem));

// Comments
router.post('/:id/comments', memberAndAdmin, asyncHandler(addComment));
router.delete('/:id/comments/:commentId', memberAndAdmin, asyncHandler(deleteComment));

export default router;
