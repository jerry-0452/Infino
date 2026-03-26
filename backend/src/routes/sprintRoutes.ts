import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import asyncHandler from 'express-async-handler';
import { 
  createSprint, 
  startSprint, 
  completeSprint, 
  addTicketsToSprint,
  getProjectSprints,
  getActiveSprintStats,
  getSprintCompletionSummary
} from '../controllers/sprintController';

const router = Router();

router.use(authMiddleware);

router.post('/', asyncHandler(createSprint));
router.get('/project/:projectId', asyncHandler(getProjectSprints));
router.patch('/:id/start', asyncHandler(startSprint));
router.get('/:id/summary', asyncHandler(getSprintCompletionSummary));
router.patch('/:id/complete', asyncHandler(completeSprint));
router.patch('/:id/tickets', asyncHandler(addTicketsToSprint));
router.get('/project/:projectId/active', asyncHandler(getActiveSprintStats));

export default router;
