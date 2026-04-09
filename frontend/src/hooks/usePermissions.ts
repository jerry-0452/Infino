import { useAuthStore } from '../store/authStore';
import type { Role } from '../types';

export const usePermissions = () => {
  const { user, currentOrg } = useAuthStore();
  
  const userRole: Role = user?.memberships?.find(
    (m) => m.organizationId === (typeof currentOrg === 'string' ? currentOrg : currentOrg?._id)
  )?.role || 'VIEWER';

  const isAdmin = userRole === 'ADMIN';
  const isMember = userRole === 'MEMBER';
  const isViewer = userRole === 'VIEWER';

  return {
    role: userRole,
    isAdmin,
    isMember,
    isViewer,
    canModify: isAdmin || isMember,
    canInvite: isAdmin,
    canManageRoles: isAdmin,
    canDelete: isAdmin || isMember, // Adjust if Member shouldn't delete certain things
  };
};
