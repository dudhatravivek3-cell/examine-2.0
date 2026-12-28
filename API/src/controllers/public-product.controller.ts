import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { Product } from '../models/product.model.js';
import {
  calculateAvailabilityStatus,
  getActiveAvailabilityMap,
  PublicAvailabilityStatus,
} from '../services/availability.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export interface PublicProductDto {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly specifications: readonly unknown[];
  readonly images: readonly unknown[];
  readonly documents: readonly unknown[];
  readonly availabilityStatus: PublicAvailabilityStatus;
  readonly updatedAt: Date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapPublicProduct(
  doc: {
    _id: unknown;
    name: string;
    slug: string;
    categoryId: unknown;
    shortDescription: string;
    detailedDescription: string;
    availableOnRequest?: boolean;
    specifications?: readonly unknown[];
    images?: readonly unknown[];
    documents?: readonly unknown[];
    updatedAt?: Date;
  },
  hasAvailableActiveBatch: boolean,
): PublicProductDto {
  const category =
    doc.categoryId && typeof doc.categoryId === 'object' && '_id' in doc.categoryId
      ? (doc.categoryId as { _id: unknown; name?: unknown })
      : null;

  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    categoryId: category ? String(category._id) : String(doc.categoryId ?? ''),
    categoryName: category && typeof category.name === 'string' ? category.name : 'Uncategorized',
    shortDescription: doc.shortDescription,
    detailedDescription: doc.detailedDescription,
    specifications: doc.specifications ?? [],
    images: doc.images ?? [],
    documents: doc.documents ?? [],
    availabilityStatus: calculateAvailabilityStatus(
      hasAvailableActiveBatch,
      Boolean(doc.availableOnRequest),
    ),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

export const listPublicProducts = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const query = (res.locals['validated']?.['query'] ?? {}) as {
      search?: string;
      categoryId?: string;
      page?: number;
      limit?: number;
    };

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const search = query.search?.trim() ?? '';

    const filter: Record<string, unknown> = { status: 'published' };
    if (query.categoryId) {
      filter['categoryId'] = query.categoryId;
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter['$or'] = [{ name: regex }, { slug: regex }, { shortDescription: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      Product.find(filter)
        .populate('categoryId', 'name')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      Product.countDocuments(filter).exec(),
    ]);

    const availabilityMap = await getActiveAvailabilityMap(docs.map((doc) => String(doc._id)));
    const products = docs.map((doc) =>
      mapPublicProduct(doc, Boolean(availabilityMap.get(String(doc._id)))),
    );
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Public products retrieved successfully',
      data: { products },
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1 && totalPages > 0,
      },
    });
  },
);

export const getPublicProductDetails = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const slugOrId = String(req.params['slugOrId'] ?? '').trim();
    if (!slugOrId) {
      throw AppError.badRequest('Product identifier is required');
    }

    const filter: Record<string, unknown> = Types.ObjectId.isValid(slugOrId)
      ? { _id: slugOrId, status: 'published' }
      : { slug: slugOrId.toLowerCase(), status: 'published' };

    const doc = await Product.findOne(filter).populate('categoryId', 'name').lean().exec();
    if (!doc) {
      throw AppError.notFound('Product not found');
    }

    const availabilityMap = await getActiveAvailabilityMap([String(doc._id)]);
    const product = mapPublicProduct(doc, Boolean(availabilityMap.get(String(doc._id))));

    sendSuccess(res, {
      statusCode: 200,
      message: 'Public product retrieved successfully',
      data: { product },
    });
  },
);
