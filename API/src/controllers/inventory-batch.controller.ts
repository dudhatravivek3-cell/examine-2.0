import { Request, Response } from 'express';
import {
  createInventoryBatch,
  getAllProductInventorySummaries,
  getInventoryBatchById,
  getProductBatchesWithSummary,
  listInventoryBatches,
  ListBatchesQuery,
  setInventoryBatchStatus,
  updateInventoryBatch,
  UpsertBatchInput,
} from '../services/inventory-batch.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

export const listBatches = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const validatedQuery = (res.locals['validated']?.['query'] ?? {}) as ListBatchesQuery;
  const result = await listInventoryBatches(validatedQuery);

  sendSuccess(res, {
    statusCode: 200,
    message: 'Inventory batches retrieved successfully',
    data: {
      batches: result.items,
    },
    meta: result.meta,
  });
});

export const getBatchDetails = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const { id } = res.locals['validated']['params'] as { id: string };
  const batch = await getInventoryBatchById(id);

  sendSuccess(res, {
    statusCode: 200,
    message: 'Inventory batch retrieved successfully',
    data: {
      batch,
    },
  });
});

export const createBatch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const payload = req.body as UpsertBatchInput;
  const batch = await createInventoryBatch(payload);

  sendSuccess(res, {
    statusCode: 201,
    message: 'Inventory batch created successfully',
    data: {
      batch,
    },
  });
});

export const updateBatch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { id } = res.locals['validated']['params'] as { id: string };
  const payload = req.body as UpsertBatchInput;
  const batch = await updateInventoryBatch(id, payload);

  sendSuccess(res, {
    statusCode: 200,
    message: 'Inventory batch updated successfully',
    data: {
      batch,
    },
  });
});

export const updateBatchStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const { isActive } = req.body as { isActive: boolean };
    const batch = await setInventoryBatchStatus(id, isActive);

    sendSuccess(res, {
      statusCode: 200,
      message: batch.isActive
        ? 'Inventory batch activated successfully'
        : 'Inventory batch deactivated successfully',
      data: {
        batch,
      },
    });
  },
);

export const listProductSummaries = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const summaries = await getAllProductInventorySummaries();

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product inventory summaries retrieved successfully',
      data: {
        summaries,
      },
    });
  },
);

export const listProductBatches = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const { productId } = res.locals['validated']['params'] as { productId: string };
    const validatedQuery = (res.locals['validated']?.['query'] ?? {}) as Omit<
      ListBatchesQuery,
      'productId'
    >;
    const result = await getProductBatchesWithSummary(productId, validatedQuery);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product inventory batches retrieved successfully',
      data: {
        summary: result.summary,
        batches: result.items,
      },
      meta: result.meta,
    });
  },
);
