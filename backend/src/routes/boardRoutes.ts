import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import { adminOnly } from '../middlewares/rbac';
import { asyncHandler } from '../utils/asyncHandler';
import { createBoard, getBoardsByProject, updateBoard, deleteBoard, duplicateBoard } from '../controllers/boardController';

const router = Router();

router.use(authMiddleware);

router.get('/project/:projectId', asyncHandler(getBoardsByProject));
router.post('/project/:projectId', adminOnly, asyncHandler(createBoard));
router.put('/:boardId', adminOnly, asyncHandler(updateBoard));
router.patch('/:boardId', adminOnly, asyncHandler(updateBoard));
router.post('/:boardId/duplicate', adminOnly, asyncHandler(duplicateBoard));
router.delete('/:boardId', adminOnly, asyncHandler(deleteBoard));

export default router;
