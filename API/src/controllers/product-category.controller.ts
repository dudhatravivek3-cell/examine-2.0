import { Request, Response } from 'express';
import {
  createProductCategory,
  getProductCategoryById,
  listProductCategories,
  ListCategoriesQuery,
  setProductCategoryStatus,
  updateProductCategory,
  UpsertCategoryInput,
} from '../services/product-category.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

export const listCategories = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const validatedQuery = (res.locals['validated']?.['query'] ?? {}) as ListCategoriesQuery;
  const result = await listProductCategories(validatedQuery);

  sendSuccess(res, {
    statusCode: 200,
    message: 'Product categories retrieved successfully',
    data: {
      categories: result.items,
    },
    meta: result.meta,
  });
});

export const getCategoryDetails = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const category = await getProductCategoryById(id);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product category retrieved successfully',
      data: {
        category,
      },
    });
  },
);

export const createCategory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const payload = req.body as UpsertCategoryInput;
  const category = await createProductCategory(payload);

  sendSuccess(res, {
    statusCode: 201,
    message: 'Product category created successfully',
    data: {
      category,
    },
  });
});

export const updateCategory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { id } = res.locals['validated']['params'] as { id: string };
  const payload = req.body as UpsertCategoryInput;
  const category = await updateProductCategory(id, payload);

  sendSuccess(res, {
    statusCode: 200,
    message: 'Product category updated successfully',
    data: {
      category,
    },
  });
});

export const updateCategoryStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const { isActive } = req.body as { isActive: boolean };
    const category = await setProductCategoryStatus(id, isActive);

    sendSuccess(res, {
      statusCode: 200,
      message: category.isActive
        ? 'Product category activated successfully'
        : 'Product category deactivated successfully',
      data: {
        category,
      },
    });
  },
);
