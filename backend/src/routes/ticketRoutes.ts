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

const router = Router();

router.use(authMiddleware);

router.post('/', asyncHandler(createTicket));
router.get('/', asyncHandler(getTickets));
router.get('/deleted/list', asyncHandler(getDeletedTickets));
router.get('/calendar', asyncHandler(getCalendarTickets));
router.get('/:id', asyncHandler(getTicketDetails));
router.put('/:id', asyncHandler(updateTicket));
router.put('/:id/status', asyncHandler(updateTicketStatus));
router.patch('/:id/move', asyncHandler(updateTicketStatus));
router.put('/:id/assign', asyncHandler(assignUsers));
router.delete('/:id', asyncHandler(deleteTicket));
router.post('/:id/reopen', asyncHandler(reopenTicket));
router.post('/:id/close', asyncHandler(closeTicket));
router.post('/:id/restore', asyncHandler(restoreTicket));
router.get('/:id/activity', asyncHandler(getTicketActivity));
router.delete('/:id/permanent', asyncHandler(permanentlyDeleteTicket));

// Ticket reorder within column (must be before /:id routes)
router.patch('/columns/:columnId/reorder', asyncHandler(reorderTicketsInColumn));

// Checklist
router.patch('/:id/checklist/reorder', asyncHandler(reorderChecklist));
router.post('/:id/checklist', asyncHandler(addChecklistItem));
router.put('/:id/checklist/:itemId', asyncHandler(updateChecklistItem));
router.patch('/:id/checklist/:itemId/toggle', asyncHandler(toggleChecklistItem));
router.delete('/:id/checklist/:itemId', asyncHandler(deleteChecklistItem));

// Comments
router.post('/:id/comments', asyncHandler(addComment));
router.delete('/:id/comments/:commentId', asyncHandler(deleteComment));

export default router;
