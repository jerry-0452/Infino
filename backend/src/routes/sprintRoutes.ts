import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import asyncHandler from 'express-async-handler';
import { 
  createSprint, 
  startSprint, 
  completeSprint, 
  addTicketsToSprint,
  getProjectSprints
} from '../controllers/sprintController';

const router = Router();

router.use(authMiddleware);

router.post('/', asyncHandler(createSprint));
router.get('/project/:projectId', asyncHandler(getProjectSprints));
router.patch('/:id/start', asyncHandler(startSprint));
router.patch('/:id/complete', asyncHandler(completeSprint));
router.patch('/:id/tickets', asyncHandler(addTicketsToSprint));

export default router;
