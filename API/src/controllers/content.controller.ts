import { Request, Response } from 'express';
import { ContentStatus } from '../models/content.model.js';
import {
  createContent,
  getAdminContentById,
  listAdminContent,
  ListContentQuery,
  setContentStatus,
  updateContent,
  UpsertContentInput,
} from '../services/content.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

export const getAdminContentList = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const query = (res.locals['validated']?.['query'] ?? {}) as ListContentQuery;
    const result = await listAdminContent(query);
    sendSuccess(res, {
      statusCode: 200,
      message: 'Content retrieved successfully',
      data: { items: result.items },
      meta: result.meta,
    });
  },
);

export const getAdminContentDetails = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const params = res.locals['validated']?.['params'] as { id: string };
    const item = await getAdminContentById(params.id);
    sendSuccess(res, {
      statusCode: 200,
      message: 'Content item retrieved successfully',
      data: { item },
    });
  },
);

export const createAdminContent = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const body = res.locals['validated']?.['body'] as UpsertContentInput;
    const item = await createContent(body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Content item created successfully',
      data: { item },
    });
  },
);

export const updateAdminContent = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const params = res.locals['validated']?.['params'] as { id: string };
    const body = res.locals['validated']?.['body'] as UpsertContentInput;
    const item = await updateContent(params.id, body);
    sendSuccess(res, {
      statusCode: 200,
      message: 'Content item updated successfully',
      data: { item },
    });
  },
);

export const patchAdminContentStatus = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const params = res.locals['validated']?.['params'] as { id: string };
    const body = res.locals['validated']?.['body'] as { status: ContentStatus };
    const item = await setContentStatus(params.id, body.status);
    sendSuccess(res, {
      statusCode: 200,
      message: 'Content status updated successfully',
      data: { item },
    });
  },
);
