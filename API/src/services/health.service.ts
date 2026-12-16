import { getDatabaseStatus } from '../config/database.js';
import { envConfig } from '../config/env.config.js';

export interface HealthStatusData {
  readonly status: 'ok';
  readonly service: string;
  readonly environment: string;
  readonly database: string;
  readonly timestamp: string;
  readonly uptimeSeconds: number;
}

export function getHealthStatus(): HealthStatusData {
  const dbStatus = getDatabaseStatus();

  return {
    status: 'ok',
    service: envConfig.appName,
    environment: envConfig.nodeEnv,
    database: dbStatus.state,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  };
}
