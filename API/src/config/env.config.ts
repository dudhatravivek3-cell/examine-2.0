import dotenv from 'dotenv';

dotenv.config();

export type NodeEnv = 'development' | 'production' | 'test';

export interface EnvConfig {
  readonly nodeEnv: NodeEnv;
  readonly port: number;
  readonly appName: string;
  readonly corsOrigins: readonly string[];
  readonly shutdownTimeoutMs: number;
}

function parseNodeEnv(value: string | undefined): NodeEnv {
  if (value === 'production' || value === 'test') {
    return value;
  }
  return 'development';
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseCorsOrigins(value: string | undefined): readonly string[] {
  if (!value || value.trim().length === 0) {
    return ['http://localhost:4200'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export const envConfig: EnvConfig = Object.freeze({
  nodeEnv: parseNodeEnv(process.env['NODE_ENV']),
  port: parsePositiveInt(process.env['PORT'], 3000),
  appName: process.env['APP_NAME']?.trim() || 'examine-v2-api',
  corsOrigins: parseCorsOrigins(process.env['CORS_ORIGINS']),
  shutdownTimeoutMs: parsePositiveInt(process.env['SHUTDOWN_TIMEOUT_MS'], 10000),
});
