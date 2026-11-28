import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const envPath = resolve(__dirname, '..', '..', '.env');

dotenv.config({ path: envPath });

export type NodeEnv = 'development' | 'production' | 'test';

export interface EnvConfig {
  readonly nodeEnv: NodeEnv;
  readonly port: number;
  readonly appName: string;
  readonly corsOrigins: readonly string[];
  readonly shutdownTimeoutMs: number;
  readonly mongoUri: string;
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

const MONGO_URI_PATTERN = /^mongodb(\+srv)?:\/\/([^/\s]+)(\/[^\s?]*)?(\?[^\s]*)?$/i;

export function validateMongoUri(value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) {
    throw new Error('Invalid MONGODB_URI: value is required and cannot be empty.');
  }
  if (!MONGO_URI_PATTERN.test(trimmed)) {
    throw new Error(
      'Invalid MONGODB_URI: must start with "mongodb://" or "mongodb+srv://" and include a host.',
    );
  }
  return trimmed;
}

export function maskMongoUri(uri: string): string {
  return uri.replace(/\/\/([^:/@\s]+):([^/@\s]+)@/, '//$1:***@');
}

export const envConfig: EnvConfig = Object.freeze({
  nodeEnv: parseNodeEnv(process.env['NODE_ENV']),
  port: parsePositiveInt(process.env['PORT'], 3000),
  appName: process.env['APP_NAME']?.trim() || 'examine-v2-api',
  corsOrigins: parseCorsOrigins(process.env['CORS_ORIGINS']),
  shutdownTimeoutMs: parsePositiveInt(process.env['SHUTDOWN_TIMEOUT_MS'], 10000),
  mongoUri: process.env['MONGODB_URI']?.trim() ?? '',
});
