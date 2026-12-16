import { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AdminRole } from '../models/admin-user.model.js';
import { AppError } from '../utils/app-error.js';
import { verifyAccessToken } from '../utils/jwt.util.js';

export interface AuthenticatedAdmin {
  readonly id: string;
  readonly email: string;
  readonly role: AdminRole;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

export function authenticateAdmin(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization');
  if (!authHeader) {
    next(AppError.unauthorized('Authentication token is required'));
    return;
  }

  const [scheme, token, ...rest] = authHeader.trim().split(/\s+/);
  if (scheme !== 'Bearer' || !token || rest.length > 0) {
    next(AppError.unauthorized('Invalid authorization header format'));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.admin = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function authorizeRoles(...allowedRoles: readonly AdminRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(AppError.unauthorized('Authentication is required'));
      return;
    }

    if (!allowedRoles.includes(req.admin.role)) {
      next(AppError.forbidden('Insufficient permissions for this resource'));
      return;
    }

    next();
  };
}
