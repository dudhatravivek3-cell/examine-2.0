import { Request, Response } from 'express';
import { ContentItem } from '../models/content.model.js';
import {
  getPublicContentBySlug,
  listPublicContent,
  listPublicFaqs,
  ListContentQuery,
} from '../services/content.service.js';
import { readStoredFile } from '../services/storage.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export const getPublicContentList = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const query = (res.locals['validated']?.['query'] ?? {}) as ListContentQuery;
    const result = await listPublicContent(query);
    sendSuccess(res, {
      statusCode: 200,
      message: 'Published content retrieved successfully',
      data: { items: result.items },
      meta: result.meta,
    });
  },
);

export const getPublicFaqList = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const categoryId =
      typeof req.query['categoryId'] === 'string' && req.query['categoryId'].trim()
        ? req.query['categoryId'].trim()
        : undefined;
    const items = await listPublicFaqs(categoryId);
    sendSuccess(res, {
      statusCode: 200,
      message: 'Published FAQs retrieved successfully',
      data: { items },
    });
  },
);

export const getPublicContentDetails = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.params['slug'] ?? '').trim();
    if (!slug) {
      throw AppError.badRequest('Content slug is required');
    }
    const { item, related } = await getPublicContentBySlug(slug);
    sendSuccess(res, {
      statusCode: 200,
      message: 'Published content retrieved successfully',
      data: { item, related },
    });
  },
);

export const getPublicContentImage = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.params['slug'] ?? '').trim().toLowerCase();
    const fileId = String(req.params['fileId'] ?? '').trim();

    const doc = await ContentItem.findOne({ slug, status: 'published' })
      .select('featuredImage')
      .lean()
      .exec();
    if (!doc?.featuredImage || doc.featuredImage.fileId !== fileId) {
      throw AppError.notFound('Image not found');
    }

    const buffer = await readStoredFile('images', fileId);
    res.setHeader('Content-Type', doc.featuredImage.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(buffer);
  },
);
