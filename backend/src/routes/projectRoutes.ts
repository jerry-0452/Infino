import { Router } from 'express';
import { 
  createProject, 
  getProjects, 
  getProjectDetailsById, 
  updateProject, 
  deleteProject,
  updateProjectMembers,
  updateMemberPermissions
} from '../controllers/projectController';
import { asyncHandler } from '../utils/asyncHandler';
import { authMiddleware } from '../middlewares/auth';
import { adminOnly } from '../middlewares/rbac';

const router = Router();

router.use(authMiddleware);

router.post('/', asyncHandler(createProject));
router.get('/', asyncHandler(getProjects));
router.get('/:id', asyncHandler(getProjectDetailsById));
router.put('/:id', adminOnly, asyncHandler(updateProject));
router.put('/:id/members', adminOnly, asyncHandler(updateProjectMembers));
router.put('/:id/member-permissions', adminOnly, asyncHandler(updateMemberPermissions));
router.delete('/:id', adminOnly, asyncHandler(deleteProject));

export default router;
