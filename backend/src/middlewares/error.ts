import { Request, Response, NextFunction } from 'express';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { sendResponse } from '../utils/response';

export const errorHandler = (
  err: Error | CustomError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR;
  let message = 'An unexpected error occurred';

  if (err instanceof CustomError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err.name === 'ValidationError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = err.message;
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = HTTP_STATUS.UNAUTHORIZED;
    message = 'Invalid token. Please log in again.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = HTTP_STATUS.UNAUTHORIZED;
    message = 'Token expired. Please log in again.';
  }

  // Log error for debugging internally (could be enhanced with a logger)
  console.error('[Error]:', err.message);

  sendResponse(res, statusCode, false, message);
};
