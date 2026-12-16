import { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { envConfig } from '../config/env.config.js';
import { UploadCategory } from '../services/storage.service.js';
import { AppError } from '../utils/app-error.js';
import { detectFileSignature } from '../utils/file-signature.util.js';

export interface ValidatedUpload {
  readonly category: UploadCategory;
  readonly buffer: Buffer;
  readonly mimeType: string;
  readonly extension: string;
  readonly sizeBytes: number;
}

declare global {
  namespace Express {
    interface Request {
      validatedUpload?: ValidatedUpload;
    }
  }
}

export interface UploadPolicyOptions {
  readonly maxSizeBytes?: number;
  readonly allowedMimeTypes?: readonly string[];
}

function getCategoryDefaults(category: UploadCategory): {
  maxSizeBytes: number;
  allowedMimeTypes: readonly string[];
} {
  if (category === 'images') {
    return {
      maxSizeBytes: envConfig.upload.maxImageSizeBytes,
      allowedMimeTypes: envConfig.upload.allowedImageMimeTypes,
    };
  }
  return {
    maxSizeBytes: envConfig.upload.maxDocumentSizeBytes,
    allowedMimeTypes: envConfig.upload.allowedDocumentMimeTypes,
  };
}

export function createUploadMiddleware(
  category: UploadCategory,
  options?: UploadPolicyOptions,
): RequestHandler {
  const defaults = getCategoryDefaults(category);
  const maxSizeBytes = options?.maxSizeBytes ?? defaults.maxSizeBytes;
  const allowedMimeTypes = options?.allowedMimeTypes ?? defaults.allowedMimeTypes;

  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxSizeBytes,
      files: 1,
    },
    fileFilter: (_req, file, callback) => {
      if (!allowedMimeTypes.includes(file.mimetype)) {
        callback(
          AppError.badRequest(`Unsupported file type. Allowed: ${allowedMimeTypes.join(', ')}`, [
            { field: 'file', message: `Unsupported MIME type: ${file.mimetype}` },
          ]),
        );
        return;
      }
      callback(null, true);
    },
  }).single('file');

  return (req: Request, res: Response, next: NextFunction): void => {
    uploader(req, res, (err: unknown) => {
      if (err) {
        next(err);
        return;
      }

      if (!req.file) {
        next(
          AppError.validation('No file provided for upload', [
            { field: 'file', message: 'A file is required under field "file"' },
          ]),
        );
        return;
      }

      if (req.file.buffer.length === 0) {
        next(
          AppError.validation('Uploaded file cannot be empty', [
            { field: 'file', message: 'File content is empty' },
          ]),
        );
        return;
      }

      const detected = detectFileSignature(req.file.buffer, req.file.mimetype);
      if (!detected || !allowedMimeTypes.includes(detected.mimeType)) {
        next(
          AppError.badRequest('File content does not match an allowed file signature', [
            { field: 'file', message: 'Invalid or spoofed file content' },
          ]),
        );
        return;
      }

      if (detected.mimeType !== req.file.mimetype) {
        next(
          AppError.badRequest('File content does not match the declared MIME type', [
            { field: 'file', message: 'File MIME type mismatch' },
          ]),
        );
        return;
      }

      req.validatedUpload = {
        category,
        buffer: req.file.buffer,
        mimeType: detected.mimeType,
        extension: detected.extension,
        sizeBytes: req.file.buffer.length,
      };
      next();
    });
  };
}
