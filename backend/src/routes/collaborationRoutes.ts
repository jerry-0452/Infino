import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import asyncHandler from 'express-async-handler';
import { 
  addComment, 
  getTicketComments, 
  createLabel, 
  getProjectLabels, 
  addDependency, 
  getTicketDependencies,
  getOrgAnalytics,
  saveFilter,
  getUserFilters,
  getTicketTimeline
} from '../controllers/collaborationController';

const router = Router();

router.use(authMiddleware);

// Comments
router.post('/comments', asyncHandler(addComment));
router.get('/tickets/:ticketId/comments', asyncHandler(getTicketComments));

// Labels
router.post('/labels', asyncHandler(createLabel));
router.get('/projects/:projectId/labels', asyncHandler(getProjectLabels));

// Dependencies
router.post('/dependencies', asyncHandler(addDependency));
router.get('/tickets/:ticketId/dependencies', asyncHandler(getTicketDependencies));

// Analytics & Dashboard
router.get('/analytics/org', asyncHandler(getOrgAnalytics));

// Timeline
router.get('/tickets/:ticketId/timeline', asyncHandler(getTicketTimeline));

// Saved Filters
router.post('/filters', asyncHandler(saveFilter));
router.get('/filters', asyncHandler(getUserFilters));

export default router;
