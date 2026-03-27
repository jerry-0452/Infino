import { Router } from 'express';
import { 
  createOrganization, 
  getMyOrganizations, 
  inviteMember, 
  acceptMembershipInvite, 
  getInviteInfoDetails,
  getOrganizationMembers,
  getOrganizationInvites,
  removeMember,
  getMemberProductivitySummary,
  updateMemberRole
} from '../controllers/organizationController';
import { asyncHandler } from '../utils/asyncHandler';
import { authMiddleware } from '../middlewares/auth';
import { adminOnly } from '../middlewares/rbac';

const router = Router();

router.post('/', authMiddleware, asyncHandler(createOrganization));
router.get('/', authMiddleware, asyncHandler(getMyOrganizations));
router.post('/invite', authMiddleware, adminOnly, asyncHandler(inviteMember));
router.post('/accept-invite', asyncHandler(acceptMembershipInvite));
router.get('/invite-info', asyncHandler(getInviteInfoDetails));
router.get('/members', authMiddleware, asyncHandler(getOrganizationMembers));
router.get('/invites', authMiddleware, adminOnly, asyncHandler(getOrganizationInvites));
router.delete('/members/:userId', authMiddleware, adminOnly, asyncHandler(removeMember));
router.get('/productivity', authMiddleware, adminOnly, asyncHandler(getMemberProductivitySummary));
router.put('/members/:id', authMiddleware, adminOnly, asyncHandler(updateMemberRole));

export default router;
