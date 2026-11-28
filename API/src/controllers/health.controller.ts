import { Request, Response } from 'express';
import { envConfig } from '../config/env.config.js';

export function getHealth(_req: Request, res: Response): void {
  res.status(200).json({
    status: 'ok',
    service: envConfig.appName,
    environment: envConfig.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
}
