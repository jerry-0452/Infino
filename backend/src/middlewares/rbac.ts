import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { Role } from '../types';

export const restrictTo = (...allowedRoles: Role[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) throw new CustomError('Authentication required', HTTP_STATUS.UNAUTHORIZED);
    if (!req.activeOrgId) throw new CustomError('Organization context required', HTTP_STATUS.FORBIDDEN);

    const membership = req.user.memberships.find(m => m.organizationId === req.activeOrgId);
    if (!membership || !allowedRoles.includes(membership.role)) {
      throw new CustomError('You do not have permission to perform this action', HTTP_STATUS.FORBIDDEN);
    }

    next();
  };
};

export const adminOnly = restrictTo('ADMIN');
export const memberAndAdmin = restrictTo('ADMIN', 'MEMBER');
