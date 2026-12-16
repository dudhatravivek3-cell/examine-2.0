import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';
import { envConfig } from '../config/env.config.js';
import { AppError } from '../utils/app-error.js';

export type UploadCategory = 'images' | 'documents';

export interface StoredFileMetadata {
  readonly fileId: string;
  readonly category: UploadCategory;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly storedAt: string;
}

const ALLOWED_CATEGORIES: readonly UploadCategory[] = ['images', 'documents'];
const SAFE_FILE_ID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/;

function getBaseStorageDir(overrideDir?: string): string {
  return resolve(overrideDir ?? envConfig.upload.storageDir);
}

function assertValidCategory(category: string): UploadCategory {
  if (!ALLOWED_CATEGORIES.includes(category as UploadCategory)) {
    throw AppError.badRequest('Invalid upload category');
  }
  return category as UploadCategory;
}

export function resolveSafeFilePath(
  category: UploadCategory,
  fileId: string,
  baseDirOverride?: string,
): string {
  const safeCategory = assertValidCategory(category);
  const cleanName = basename(fileId);

  if (cleanName !== fileId || !SAFE_FILE_ID_REGEX.test(cleanName)) {
    throw AppError.badRequest('Invalid file identifier');
  }

  const categoryDir = resolve(getBaseStorageDir(baseDirOverride), safeCategory);
  const resolvedPath = resolve(categoryDir, cleanName);

  if (!resolvedPath.startsWith(categoryDir + sep)) {
    throw AppError.badRequest('Invalid storage path');
  }

  return resolvedPath;
}

export async function saveUploadedFile(params: {
  readonly category: UploadCategory;
  readonly buffer: Buffer;
  readonly mimeType: string;
  readonly extension: string;
  readonly storageDirOverride?: string;
}): Promise<StoredFileMetadata> {
  const safeCategory = assertValidCategory(params.category);
  const cleanExt = params.extension.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!cleanExt) {
    throw AppError.badRequest('Invalid file extension');
  }

  const fileId = `${randomUUID()}.${cleanExt}`;
  const categoryDir = resolve(getBaseStorageDir(params.storageDirOverride), safeCategory);
  await mkdir(categoryDir, { recursive: true });

  const targetPath = resolveSafeFilePath(safeCategory, fileId, params.storageDirOverride);
  await writeFile(targetPath, params.buffer, { flag: 'wx' });

  return {
    fileId,
    category: safeCategory,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
    storedAt: new Date().toISOString(),
  };
}

export async function readStoredFile(
  category: UploadCategory,
  fileId: string,
  storageDirOverride?: string,
): Promise<Buffer> {
  const targetPath = resolveSafeFilePath(category, fileId, storageDirOverride);
  try {
    return await readFile(targetPath);
  } catch (error) {
    const nodeErr = error as NodeJS.ErrnoException;
    if (nodeErr.code === 'ENOENT') {
      throw AppError.notFound('File not found');
    }
    throw error;
  }
}

export async function deleteStoredFile(
  category: UploadCategory,
  fileId: string,
  storageDirOverride?: string,
): Promise<void> {
  const targetPath = resolveSafeFilePath(category, fileId, storageDirOverride);
  try {
    await unlink(targetPath);
  } catch (error) {
    const nodeErr = error as NodeJS.ErrnoException;
    if (nodeErr.code !== 'ENOENT') {
      throw error;
    }
  }
}
