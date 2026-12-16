import { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service.js';
import { sendSuccess } from '../utils/api-response.js';

export function getHealth(_req: Request, res: Response): void {
  const data = getHealthStatus();

  sendSuccess(res, {
    statusCode: 200,
    message: 'Service is healthy',
    data,
  });
}
