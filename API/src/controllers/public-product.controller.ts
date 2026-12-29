import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { ProductCategory } from '../models/product-category.model.js';
import { Product, ProductMediaAttributes } from '../models/product.model.js';
import {
  calculateAvailabilityStatus,
  getActiveAvailabilityMap,
  PublicAvailabilityStatus,
} from '../services/availability.service.js';
import { readStoredFile, UploadCategory } from '../services/storage.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export interface PublicProductMediaDto {
  readonly fileId: string;
  readonly category: 'images' | 'documents';
  readonly title: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly displayOrder: number;
}

export interface PublicProductDto {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly specifications: readonly unknown[];
  readonly images: readonly PublicProductMediaDto[];
  readonly documents: readonly PublicProductMediaDto[];
  readonly availabilityStatus: PublicAvailabilityStatus;
  readonly updatedAt: Date;
}

const SAFE_INLINE_DOCUMENT_MIME_TYPES = new Set(['application/pdf', 'text/plain']);
const ALLOWED_PUBLIC_DOCUMENT_MIME_TYPES = new Set(['application/pdf', 'text/plain']);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toPublicMediaDto(item: ProductMediaAttributes): PublicProductMediaDto {
  return {
    fileId: item.fileId,
    category: item.category,
    title: item.title,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    displayOrder: item.displayOrder,
  };
}

function sanitizeDownloadFilename(title: string, fileId: string): string {
  const extMatch = /\.([a-z0-9]+)$/i.exec(fileId);
  const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : '';
  const cleaned = title
    .replace(/[\r\n"\\/:*?<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  if (!cleaned) {
    return fileId;
  }
  return ext && !cleaned.toLowerCase().endsWith(ext) ? `${cleaned}${ext}` : cleaned;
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
    images?: readonly ProductMediaAttributes[];
    documents?: readonly ProductMediaAttributes[];
    updatedAt?: Date;
  },
  hasAvailableActiveBatch: boolean,
): PublicProductDto {
  const category =
    doc.categoryId && typeof doc.categoryId === 'object' && '_id' in doc.categoryId
      ? (doc.categoryId as { _id: unknown; name?: unknown })
      : null;

  const publicImages = (doc.images ?? []).map(toPublicMediaDto);
  const publicDocuments = (doc.documents ?? [])
    .filter((item) => item.visibility === 'public')
    .map(toPublicMediaDto);

  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    categoryId: category ? String(category._id) : String(doc.categoryId ?? ''),
    categoryName: category && typeof category.name === 'string' ? category.name : 'Uncategorized',
    shortDescription: doc.shortDescription,
    detailedDescription: doc.detailedDescription,
    specifications: doc.specifications ?? [],
    images: publicImages,
    documents: publicDocuments,
    availabilityStatus: calculateAvailabilityStatus(
      hasAvailableActiveBatch,
      Boolean(doc.availableOnRequest),
    ),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

export const listPublicCategories = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const docs = await ProductCategory.find({ isActive: true })
      .select('_id name slug description')
      .sort({ name: 1 })
      .lean()
      .exec();

    const categories = docs.map((doc) => ({
      id: String(doc._id),
      name: doc.name,
      slug: doc.slug,
      description: doc.description,
    }));

    sendSuccess(res, {
      statusCode: 200,
      message: 'Public categories retrieved successfully',
      data: { categories },
    });
  },
);

export const listPublicProducts = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const query = (res.locals['validated']?.['query'] ?? {}) as {
      search?: string;
      categoryId?: string;
      page?: number;
      limit?: number;
    };

    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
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

export const getPublicProductMedia = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const slugOrId = String(req.params['slugOrId'] ?? '').trim();
    const category = String(req.params['category'] ?? '').trim() as UploadCategory;
    const fileId = String(req.params['fileId'] ?? '').trim();

    if (category !== 'images' && category !== 'documents') {
      throw AppError.notFound('Media not found');
    }

    const filter: Record<string, unknown> = Types.ObjectId.isValid(slugOrId)
      ? { _id: slugOrId, status: 'published' }
      : { slug: slugOrId.toLowerCase(), status: 'published' };

    if (category === 'images') {
      const doc = await Product.findOne(filter).select('images').lean().exec();
      if (!doc) {
        throw AppError.notFound('Product not found');
      }

      const matched = (doc.images ?? []).find((item) => item.fileId === fileId);
      if (!matched || !matched.mimeType.startsWith('image/')) {
        throw AppError.notFound('Image not found');
      }

      const buffer = await readStoredFile('images', fileId);
      res.setHeader('Content-Type', matched.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.status(200).send(buffer);
      return;
    }

    // Controlled public access for explicitly public documents only
    const doc = await Product.findOne(filter).select('documents').lean().exec();
    if (!doc) {
      throw AppError.notFound('Document not found');
    }

    const matched = (doc.documents ?? []).find(
      (item) => item.fileId === fileId && item.visibility === 'public',
    );
    if (!matched) {
      throw AppError.notFound('Document not found');
    }

    const buffer = await readStoredFile('documents', fileId);
    const safeMime = ALLOWED_PUBLIC_DOCUMENT_MIME_TYPES.has(matched.mimeType)
      ? matched.mimeType
      : 'application/octet-stream';
    const downloadParam = String(req.query['download'] ?? '').toLowerCase();
    const forceDownload =
      downloadParam === '1' ||
      downloadParam === 'true' ||
      !SAFE_INLINE_DOCUMENT_MIME_TYPES.has(safeMime);
    const filename = sanitizeDownloadFilename(matched.title, matched.fileId);

    res.setHeader('Content-Type', safeMime);
    res.setHeader(
      'Content-Disposition',
      `${forceDownload ? 'attachment' : 'inline'}; filename="${filename}"`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(buffer);
  },
);
