import { Request, Response } from 'express';
import { ProductStatus } from '../models/product.model.js';
import {
  createProduct,
  getProductById,
  listProducts,
  ListProductsQuery,
  setProductStatus,
  updateProduct,
  UpsertProductInput,
} from '../services/product.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

export const listAdminProducts = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const validatedQuery = (res.locals['validated']?.['query'] ?? {}) as ListProductsQuery;
    const result = await listProducts(validatedQuery);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Products retrieved successfully',
      data: {
        products: result.items,
      },
      meta: result.meta,
    });
  },
);

export const getAdminProductDetails = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const product = await getProductById(id);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product retrieved successfully',
      data: {
        product,
      },
    });
  },
);

export const createAdminProduct = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const payload = req.body as UpsertProductInput;
    const product = await createProduct(payload);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Product created successfully',
      data: {
        product,
      },
    });
  },
);

export const updateAdminProduct = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const payload = req.body as UpsertProductInput;
    const product = await updateProduct(id, payload);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product updated successfully',
      data: {
        product,
      },
    });
  },
);

export const updateAdminProductStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const { status } = req.body as { status: ProductStatus };
    const product = await setProductStatus(id, status);

    sendSuccess(res, {
      statusCode: 200,
      message: `Product status updated to ${product.status}`,
      data: {
        product,
      },
    });
  },
);
