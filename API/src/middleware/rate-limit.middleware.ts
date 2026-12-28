import { NextFunction, Request, RequestHandler, Response } from 'express';
import { sendError } from '../utils/api-response.js';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export function createInMemoryRateLimiter(options: {
  readonly windowMs: number;
  readonly maxRequests: number;
  readonly message?: string;
}): RequestHandler {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      sendError(res, {
        statusCode: 429,
        code: 'TOO_MANY_REQUESTS',
        message: options.message ?? 'Too many requests. Please try again later.',
      });
      return;
    }

    existing.count += 1;
    next();
  };
}
