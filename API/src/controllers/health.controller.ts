import { Request, Response } from 'express';
import { getDatabaseStatus } from '../config/database.js';
import { envConfig } from '../config/env.config.js';

export function getHealth(_req: Request, res: Response): void {
  const dbStatus = getDatabaseStatus();

  res.status(200).json({
    status: 'ok',
    service: envConfig.appName,
    environment: envConfig.nodeEnv,
    database: dbStatus.state,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
}
