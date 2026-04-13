import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

import { IMembership } from '../types';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    memberships: IMembership[];
  };
  activeOrgId?: string;
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    throw new CustomError('No token, authorization denied', HTTP_STATUS.UNAUTHORIZED);
  }

  try {
    const secret = process.env.JWT_SECRET || 'secret';
    const decoded = jwt.verify(token, secret) as any;
    req.user = decoded;

    const orgId = req.header('X-Organization-Id');
    if (orgId) {
      // SECURITY FIX: Prevent Organization Data Leaks
      // Verify the user actually belongs to the organization they are requesting data for
      const hasMembership = decoded.memberships?.some((m: any) => String(m.organizationId) === String(orgId));
      
      if (!hasMembership) {
        throw new CustomError('Security Protocol Breach: Unauthorized organization context detected. Access denied.', HTTP_STATUS.FORBIDDEN);
      }
      
      req.activeOrgId = orgId;
    }
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new CustomError('Token expired', HTTP_STATUS.UNAUTHORIZED);
    }
    throw new CustomError('Token is not valid', HTTP_STATUS.UNAUTHORIZED);
  }
};
