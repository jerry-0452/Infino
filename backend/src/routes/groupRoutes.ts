import { Router } from 'express';
import { 
  createGroup, 
  getGroups, 
  updateGroup, 
  deleteGroup 
} from '../controllers/groupController';
import { asyncHandler } from '../utils/asyncHandler';
import { authMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authMiddleware);

router.post('/', asyncHandler(createGroup));
router.get('/', asyncHandler(getGroups));
router.put('/:id', asyncHandler(updateGroup));
router.delete('/:id', asyncHandler(deleteGroup));

export default router;
