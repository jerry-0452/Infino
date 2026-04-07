import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { HTTP_STATUS } from '../constants';
import { sendResponse } from '../utils/response';
import { 
  createShareLinkService, 
  getSharedTicketService, 
  shareTicketByEmailService, 
  revokeShareLinkService,
  joinThroughShareService
} from '../services/shareService';

export const createShareLink = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const config = req.body;
  const userId = req.user!.userId;

  const share = await createShareLinkService(id as string, userId, config);
  const shareUrl = `${process.env.FRONTEND_URL}/#/tickets/share/${share.token}`;
  
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Share link generated', { shareUrl, share });
};

export const getSharedTicket = async (req: AuthRequest, res: Response) => {
  const { token } = req.params;
  const data = await getSharedTicketService(token as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket retrieved', data);
};

export const shareTicketByEmail = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const data = req.body;
  const userId = req.user!.userId;

  await shareTicketByEmailService(id as string, userId, data);
  sendResponse(res, HTTP_STATUS.OK, true, 'Share invitation sent successfully');
};

export const revokeShareLink = async (req: AuthRequest, res: Response) => {
  const { token } = req.params;
  const userId = req.user!.userId;

  await revokeShareLinkService(token as string, userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Share link revoked successfully');
};

export const joinThroughShare = async (req: AuthRequest, res: Response) => {
  const { token } = req.params;
  const userData = req.body;
  const data = await joinThroughShareService(token as string, userData);
  sendResponse(res, HTTP_STATUS.OK, true, 'Successfully joined via share link', data);
};
