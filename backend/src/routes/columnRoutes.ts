import { Router } from 'express';
import { 
  getProjectColumns, 
  createColumn, 
  updateColumn, 
  deleteColumn, 
  reorderColumns,
  copyColumnToBoard
} from '../controllers/columnController';
import { asyncHandler } from '../utils/asyncHandler';
import { authMiddleware } from '../middlewares/auth';
import { adminOnly } from '../middlewares/rbac';

const router = Router();

router.use(authMiddleware);

router.patch('/reorder', asyncHandler(reorderColumns));
router.post('/:id/copy', adminOnly, asyncHandler(copyColumnToBoard));
router.get('/:projectId', asyncHandler(getProjectColumns));
router.post('/:projectId', adminOnly, asyncHandler(createColumn));
router.put('/:id', adminOnly, asyncHandler(updateColumn));
router.patch('/:id', adminOnly, asyncHandler(updateColumn));
router.delete('/:id', adminOnly, asyncHandler(deleteColumn));

export default router;
