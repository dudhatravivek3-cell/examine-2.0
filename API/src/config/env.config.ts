import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const apiRootDir = resolve(__dirname, '..', '..');
const envPath = resolve(apiRootDir, '.env');

dotenv.config({ path: envPath });

export type NodeEnv = 'development' | 'production' | 'test';

export interface UploadConfig {
  readonly storageDir: string;
  readonly maxImageSizeBytes: number;
  readonly maxDocumentSizeBytes: number;
  readonly allowedImageMimeTypes: readonly string[];
  readonly allowedDocumentMimeTypes: readonly string[];
}

export interface EnvConfig {
  readonly nodeEnv: NodeEnv;
  readonly port: number;
  readonly appName: string;
  readonly publicSiteUrl: string;
  readonly corsOrigins: readonly string[];
  readonly shutdownTimeoutMs: number;
  readonly mongoUri: string;
  readonly jwtSecret: string;
  readonly jwtExpiresIn: string;
  readonly bcryptSaltRounds: number;
  readonly upload: UploadConfig;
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

function parseSaltRounds(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed)) {
    return 12;
  }
  return Math.min(14, Math.max(10, parsed));
}

function parseCsvList(value: string | undefined, fallback: readonly string[]): readonly string[] {
  if (!value || value.trim().length === 0) {
    return fallback;
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function resolveStorageDir(rawDir: string | undefined): string {
  const value = rawDir?.trim() || './storage/uploads';
  return isAbsolute(value) ? resolve(value) : resolve(apiRootDir, value);
}

const MONGO_URI_PATTERN = /^mongodb(\+srv)?:\/\/([^/\s]+)(\/[^\s?]*)?(\?[^\s]*)?$/i;
const JWT_EXPIRY_PATTERN = /^(\d+)([smhd])?$/i;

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

export function validateJwtSecret(value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) {
    throw new Error('Invalid JWT_SECRET: value is required and cannot be empty.');
  }
  if (trimmed.length < 32) {
    throw new Error('Invalid JWT_SECRET: must be at least 32 characters long.');
  }
  return trimmed;
}

export function validateJwtExpiresIn(value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || !JWT_EXPIRY_PATTERN.test(trimmed)) {
    throw new Error(
      'Invalid JWT_EXPIRES_IN: must be a positive duration like "15m", "1h", "7d", or seconds.',
    );
  }
  return trimmed;
}

export function validateAuthConfig(): void {
  validateJwtSecret(process.env['JWT_SECRET'] ?? envConfig.jwtSecret);
  validateJwtExpiresIn(process.env['JWT_EXPIRES_IN'] ?? envConfig.jwtExpiresIn);
}

export function maskMongoUri(uri: string): string {
  return uri.replace(/\/\/([^:/@\s]+):([^/@\s]+)@/, '//$1:***@');
}

export const envConfig: EnvConfig = Object.freeze({
  nodeEnv: parseNodeEnv(process.env['NODE_ENV']),
  port: parsePositiveInt(process.env['PORT'], 3000),
  appName: process.env['APP_NAME']?.trim() || 'examine-v2-api',
  publicSiteUrl: (process.env['PUBLIC_SITE_URL']?.trim() || 'https://example.com').replace(
    /\/+$/,
    '',
  ),
  corsOrigins: parseCsvList(process.env['CORS_ORIGINS'], [
    'http://localhost:4200',
    'http://localhost:4201',
    'http://127.0.0.1:4200',
    'http://127.0.0.1:4201',
  ]),
  shutdownTimeoutMs: parsePositiveInt(process.env['SHUTDOWN_TIMEOUT_MS'], 10000),
  mongoUri: process.env['MONGODB_URI']?.trim() ?? '',
  jwtSecret: process.env['JWT_SECRET']?.trim() ?? '',
  jwtExpiresIn: process.env['JWT_EXPIRES_IN']?.trim() || '1h',
  bcryptSaltRounds: parseSaltRounds(process.env['BCRYPT_SALT_ROUNDS']),
  upload: Object.freeze({
    storageDir: resolveStorageDir(process.env['UPLOAD_STORAGE_DIR']),
    maxImageSizeBytes: parsePositiveInt(process.env['UPLOAD_MAX_IMAGE_SIZE_BYTES'], 5 * 1024 * 1024),
    maxDocumentSizeBytes: parsePositiveInt(
      process.env['UPLOAD_MAX_DOC_SIZE_BYTES'],
      10 * 1024 * 1024,
    ),
    allowedImageMimeTypes: parseCsvList(process.env['UPLOAD_ALLOWED_IMAGE_TYPES'], [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]),
    allowedDocumentMimeTypes: parseCsvList(process.env['UPLOAD_ALLOWED_DOC_TYPES'], [
      'application/pdf',
      'text/plain',
    ]),
  }),
});
