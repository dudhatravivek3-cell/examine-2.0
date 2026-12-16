import { Request, Response } from 'express';
import { readStoredFile, saveUploadedFile, UploadCategory } from '../services/storage.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
};

function handleUpload(category: UploadCategory, successMessage: string) {
  return asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const upload = req.validatedUpload;
    if (!upload || upload.category !== category) {
      throw AppError.badRequest('Missing validated upload payload');
    }

    const metadata = await saveUploadedFile({
      category: upload.category,
      buffer: upload.buffer,
      mimeType: upload.mimeType,
      extension: upload.extension,
    });

    sendSuccess(res, {
      statusCode: 201,
      message: successMessage,
      data: metadata,
    });
  });
}

export const uploadImage = handleUpload('images', 'Image uploaded successfully');
export const uploadDocument = handleUpload('documents', 'Document uploaded successfully');

export const downloadPrivateUpload = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const rawCategory = req.params['category'];
    const rawFileId = req.params['fileId'];
    const category = (typeof rawCategory === 'string' ? rawCategory : '') as UploadCategory;
    const fileId = typeof rawFileId === 'string' ? rawFileId : '';

    const buffer = await readStoredFile(category, fileId);
    const ext = fileId.split('.').pop()?.toLowerCase() ?? '';
    const contentType = MIME_BY_EXTENSION[ext] ?? 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).send(buffer);
  },
);
