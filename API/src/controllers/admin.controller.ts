import { Request, Response } from 'express';
import { sendSuccess } from '../utils/api-response.js';

export function getAdminProfile(req: Request, res: Response): void {
  sendSuccess(res, {
    statusCode: 200,
    message: 'Authenticated admin profile',
    data: {
      admin: req.admin,
    },
  });
}

export function getRestrictedSummary(req: Request, res: Response): void {
  sendSuccess(res, {
    statusCode: 200,
    message: 'Authorized admin access granted',
    data: {
      access: 'granted',
      role: req.admin?.role,
    },
  });
}
