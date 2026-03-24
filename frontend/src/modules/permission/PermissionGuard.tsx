import { useAuthStore } from '../../store/authStore';
import type { Role } from '../../types';

interface Props {
  allowedRoles: Role[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const PermissionGuard = ({ allowedRoles, children, fallback = null }: Props) => {
  const user = useAuthStore(state => state.user);
  
  if (!user) return <>{fallback}</>;
  
  const userRole = user.memberships?.[0]?.role || 'VIEWER';
  const hasPermission = allowedRoles.includes(userRole);
  
  if (!hasPermission) return <>{fallback}</>;
  
  return <>{children}</>;
};
