import { Types } from 'mongoose';
import {
  ContentImageAttributes,
  ContentItem,
  ContentStatus,
  ContentType,
} from '../models/content.model.js';
import { ProductCategory } from '../models/product-category.model.js';
import { Product } from '../models/product.model.js';
import { AppError } from '../utils/app-error.js';
import { sanitizeContentHtml } from '../utils/html-sanitizer.js';
import { slugifyCategoryName } from './product-category.service.js';

export interface RelatedProductSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status?: string;
}

export interface ContentRecord {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly contentType: ContentType;
  readonly excerpt: string;
  readonly body: string;
  readonly featuredImage: ContentImageAttributes | null;
  readonly categoryId: string | null;
  readonly categoryName: string | null;
  readonly relatedProductIds: readonly string[];
  readonly relatedProducts: readonly RelatedProductSummary[];
  readonly tags: readonly string[];
  readonly author: string;
  readonly status: ContentStatus;
  readonly displayOrder: number;
  readonly publishedAt: Date | null;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface PublicContentImageDto {
  readonly fileId: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly alt: string;
}

export interface PublicContentDto {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly contentType: ContentType;
  readonly excerpt: string;
  readonly body: string;
  readonly featuredImage: PublicContentImageDto | null;
  readonly categoryId: string | null;
  readonly categoryName: string | null;
  readonly relatedProducts: readonly RelatedProductSummary[];
  readonly tags: readonly string[];
  readonly author: string;
  readonly displayOrder: number;
  readonly publishedAt: Date | null;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly updatedAt: Date;
}

export interface UpsertContentInput {
  readonly title: string;
  readonly slug?: string;
  readonly contentType: ContentType;
  readonly excerpt?: string;
  readonly body: string;
  readonly featuredImage?: ContentImageAttributes | null;
  readonly categoryId?: string | null;
  readonly relatedProductIds?: readonly string[];
  readonly tags?: readonly string[];
  readonly author?: string;
  readonly status?: ContentStatus;
  readonly displayOrder?: number;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export interface ListContentQuery {
  readonly search?: string;
  readonly contentType?: 'all' | ContentType;
  readonly status?: 'all' | ContentStatus;
  readonly categoryId?: string;
  readonly productId?: string;
  readonly tag?: string;
  readonly page?: number;
  readonly limit?: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveSlug(title: string, explicitSlug?: string): string {
  const candidate = explicitSlug ? explicitSlug.trim().toLowerCase() : slugifyCategoryName(title);
  if (!candidate || candidate.length < 2) {
    throw AppError.validation('Request validation failed', [
      { field: explicitSlug ? 'slug' : 'title', message: 'Unable to derive a valid content slug' },
    ]);
  }
  return candidate.slice(0, 180);
}

function normalizeTags(tags?: readonly string[]): string[] {
  if (!tags || tags.length === 0) return [];
  return Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))).slice(0, 15);
}

function mapCategoryRef(ref: unknown): { id: string | null; name: string | null } {
  if (!ref) return { id: null, name: null };
  if (typeof ref === 'object' && '_id' in ref) {
    const obj = ref as { _id: unknown; name?: unknown };
    return {
      id: String(obj._id),
      name: typeof obj.name === 'string' ? obj.name : null,
    };
  }
  return { id: String(ref), name: null };
}

function mapProductRefs(refs: unknown): RelatedProductSummary[] {
  if (!Array.isArray(refs)) return [];
  const results: RelatedProductSummary[] = [];
  for (const ref of refs) {
    if (ref && typeof ref === 'object' && '_id' in ref) {
      const obj = ref as { _id: unknown; name?: unknown; slug?: unknown; status?: unknown };
      results.push({
        id: String(obj._id),
        name: typeof obj.name === 'string' ? obj.name : 'Product',
        slug: typeof obj.slug === 'string' ? obj.slug : String(obj._id),
        status: typeof obj.status === 'string' ? obj.status : undefined,
      });
    }
  }
  return results;
}

function mapContentDoc(doc: {
  _id: unknown;
  title: string;
  slug: string;
  contentType: ContentType;
  excerpt?: string;
  body: string;
  featuredImage?: ContentImageAttributes | null;
  categoryId?: unknown;
  relatedProductIds?: unknown;
  tags?: string[];
  author?: string;
  status: ContentStatus;
  displayOrder?: number;
  publishedAt?: Date | null;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: Date;
  updatedAt?: Date;
}): ContentRecord {
  const category = mapCategoryRef(doc.categoryId);
  const relatedProducts = mapProductRefs(doc.relatedProductIds);
  const relatedProductIds = Array.isArray(doc.relatedProductIds)
    ? doc.relatedProductIds.map((ref) =>
        ref && typeof ref === 'object' && '_id' in ref
          ? String((ref as { _id: unknown })._id)
          : String(ref),
      )
    : [];

  return {
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    contentType: doc.contentType,
    excerpt: doc.excerpt ?? '',
    body: doc.body,
    featuredImage: doc.featuredImage ? { ...doc.featuredImage } : null,
    categoryId: category.id,
    categoryName: category.name,
    relatedProductIds,
    relatedProducts,
    tags: [...(doc.tags ?? [])],
    author: doc.author ?? '',
    status: doc.status,
    displayOrder: doc.displayOrder ?? 0,
    publishedAt: doc.publishedAt ?? null,
    seoTitle: doc.seoTitle ?? '',
    seoDescription: doc.seoDescription ?? '',
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

export function toPublicContentDto(record: ContentRecord): PublicContentDto {
  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    contentType: record.contentType,
    excerpt: record.excerpt,
    body: sanitizeContentHtml(record.body),
    featuredImage: record.featuredImage
      ? {
          fileId: record.featuredImage.fileId,
          mimeType: record.featuredImage.mimeType,
          sizeBytes: record.featuredImage.sizeBytes,
          alt: record.featuredImage.alt,
        }
      : null,
    categoryId: record.categoryId,
    categoryName: record.categoryName,
    relatedProducts: record.relatedProducts
      .filter((p) => !p.status || p.status === 'published')
      .map(({ id, name, slug }) => ({ id, name, slug })),
    tags: record.tags,
    author: record.author,
    displayOrder: record.displayOrder,
    publishedAt: record.publishedAt,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    updatedAt: record.updatedAt,
  };
}

async function validateReferences(
  categoryId?: string | null,
  relatedProductIds?: readonly string[],
): Promise<void> {
  if (categoryId) {
    const exists = await ProductCategory.exists({ _id: categoryId }).exec();
    if (!exists) {
      throw AppError.validation('Request validation failed', [
        { field: 'categoryId', message: 'Selected category does not exist' },
      ]);
    }
  }
  if (relatedProductIds && relatedProductIds.length > 0) {
    const uniqueIds = Array.from(new Set(relatedProductIds));
    const count = await Product.countDocuments({ _id: { $in: uniqueIds } }).exec();
    if (count !== uniqueIds.length) {
      throw AppError.validation('Request validation failed', [
        { field: 'relatedProductIds', message: 'One or more related products do not exist' },
      ]);
    }
  }
}

export async function listAdminContent(query: ListContentQuery) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const search = query.search?.trim() ?? '';
  const filter: Record<string, unknown> = {};

  if (query.contentType && query.contentType !== 'all') {
    filter['contentType'] = query.contentType;
  }
  if (query.status && query.status !== 'all') {
    filter['status'] = query.status;
  }
  if (query.categoryId) {
    filter['categoryId'] = query.categoryId;
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter['$or'] = [{ title: regex }, { slug: regex }, { excerpt: regex }];
  }

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    ContentItem.find(filter)
      .populate('categoryId', 'name')
      .populate('relatedProductIds', 'name slug status')
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    ContentItem.countDocuments(filter).exec(),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    items: docs.map((doc) => mapContentDoc(doc)),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
    },
  };
}

export async function getAdminContentById(id: string): Promise<ContentRecord> {
  const doc = await ContentItem.findById(id)
    .populate('categoryId', 'name')
    .populate('relatedProductIds', 'name slug status')
    .lean()
    .exec();

  if (!doc) {
    throw AppError.notFound('Content item not found');
  }
  return mapContentDoc(doc);
}

export async function createContent(input: UpsertContentInput): Promise<ContentRecord> {
  const title = input.title.trim();
  const slug = resolveSlug(title, input.slug);
  const existing = await ContentItem.exists({ slug }).exec();
  if (existing) {
    throw AppError.conflict('Content with this slug already exists');
  }

  await validateReferences(input.categoryId, input.relatedProductIds);
  const status: ContentStatus = input.status ?? 'draft';
  const sanitizedBody = sanitizeContentHtml(input.body);
  if (!sanitizedBody) {
    throw AppError.validation('Request validation failed', [
      { field: 'body', message: 'Main content cannot be empty after sanitization' },
    ]);
  }

  const created = await ContentItem.create({
    title,
    slug,
    contentType: input.contentType,
    excerpt: input.excerpt?.trim() ?? '',
    body: sanitizedBody,
    featuredImage: input.featuredImage ?? null,
    categoryId: input.categoryId ? new Types.ObjectId(input.categoryId) : null,
    relatedProductIds: Array.from(new Set(input.relatedProductIds ?? [])).map(
      (id) => new Types.ObjectId(id),
    ),
    tags: normalizeTags(input.tags),
    author: input.author?.trim() ?? '',
    status,
    displayOrder: input.displayOrder ?? 0,
    publishedAt: status === 'published' ? new Date() : null,
    seoTitle: input.seoTitle?.trim() ?? '',
    seoDescription: input.seoDescription?.trim() ?? '',
  });

  return getAdminContentById(String(created._id));
}

export async function updateContent(id: string, input: UpsertContentInput): Promise<ContentRecord> {
  const existing = await ContentItem.findById(id).lean().exec();
  if (!existing) {
    throw AppError.notFound('Content item not found');
  }

  const title = input.title.trim();
  const slug = resolveSlug(title, input.slug);
  const conflict = await ContentItem.exists({ slug, _id: { $ne: id } }).exec();
  if (conflict) {
    throw AppError.conflict('Content with this slug already exists');
  }

  await validateReferences(input.categoryId, input.relatedProductIds);
  const status: ContentStatus = input.status ?? existing.status;
  const sanitizedBody = sanitizeContentHtml(input.body);
  if (!sanitizedBody) {
    throw AppError.validation('Request validation failed', [
      { field: 'body', message: 'Main content cannot be empty after sanitization' },
    ]);
  }

  const publishedAt =
    status === 'published' ? (existing.publishedAt ?? new Date()) : existing.publishedAt ?? null;

  await ContentItem.findByIdAndUpdate(
    id,
    {
      $set: {
        title,
        slug,
        contentType: input.contentType,
        excerpt: input.excerpt?.trim() ?? '',
        body: sanitizedBody,
        featuredImage: input.featuredImage ?? null,
        categoryId: input.categoryId ? new Types.ObjectId(input.categoryId) : null,
        relatedProductIds: Array.from(new Set(input.relatedProductIds ?? [])).map(
          (pid) => new Types.ObjectId(pid),
        ),
        tags: normalizeTags(input.tags),
        author: input.author?.trim() ?? '',
        status,
        displayOrder: input.displayOrder ?? existing.displayOrder ?? 0,
        publishedAt,
        seoTitle: input.seoTitle?.trim() ?? '',
        seoDescription: input.seoDescription?.trim() ?? '',
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).exec();

  return getAdminContentById(id);
}

export async function setContentStatus(id: string, status: ContentStatus): Promise<ContentRecord> {
  const existing = await ContentItem.findById(id).lean().exec();
  if (!existing) {
    throw AppError.notFound('Content item not found');
  }

  const publishedAt =
    status === 'published' ? (existing.publishedAt ?? new Date()) : existing.publishedAt ?? null;

  await ContentItem.findByIdAndUpdate(
    id,
    { $set: { status, publishedAt } },
    { returnDocument: 'after', runValidators: true },
  ).exec();

  return getAdminContentById(id);
}

export async function listPublicContent(query: ListContentQuery) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 12;
  const search = query.search?.trim() ?? '';
  const filter: Record<string, unknown> = { status: 'published' };

  if (query.contentType && query.contentType !== 'all') {
    filter['contentType'] = query.contentType;
  } else {
    filter['contentType'] = { $ne: 'faq' };
  }
  if (query.categoryId) {
    filter['categoryId'] = query.categoryId;
  }
  if (query.productId) {
    filter['relatedProductIds'] = query.productId;
  }
  if (query.tag?.trim()) {
    filter['tags'] = new RegExp(`^${escapeRegex(query.tag.trim())}$`, 'i');
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter['$or'] = [{ title: regex }, { excerpt: regex }, { tags: regex }];
  }

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    ContentItem.find(filter)
      .populate('categoryId', 'name')
      .populate('relatedProductIds', 'name slug status')
      .sort({ displayOrder: 1, publishedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    ContentItem.countDocuments(filter).exec(),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    items: docs.map((doc) => toPublicContentDto(mapContentDoc(doc))),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
    },
  };
}

export async function listPublicFaqs(categoryId?: string): Promise<PublicContentDto[]> {
  const filter: Record<string, unknown> = { contentType: 'faq', status: 'published' };
  if (categoryId) {
    filter['categoryId'] = categoryId;
  }

  const docs = await ContentItem.find(filter)
    .populate('categoryId', 'name')
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean()
    .exec();

  return docs.map((doc) => toPublicContentDto(mapContentDoc(doc)));
}

export async function getPublicContentBySlug(slug: string): Promise<{
  item: PublicContentDto;
  related: PublicContentDto[];
}> {
  const doc = await ContentItem.findOne({
    slug: slug.trim().toLowerCase(),
    status: 'published',
  })
    .populate('categoryId', 'name')
    .populate('relatedProductIds', 'name slug status')
    .lean()
    .exec();

  if (!doc) {
    throw AppError.notFound('Content not found');
  }

  const item = toPublicContentDto(mapContentDoc(doc));
  const relatedFilter: Record<string, unknown> = {
    _id: { $ne: doc._id },
    status: 'published',
    contentType: { $ne: 'faq' },
  };
  if (doc.categoryId) {
    relatedFilter['categoryId'] = doc.categoryId;
  } else {
    relatedFilter['contentType'] = doc.contentType;
  }

  const relatedDocs = await ContentItem.find(relatedFilter)
    .populate('categoryId', 'name')
    .populate('relatedProductIds', 'name slug status')
    .sort({ publishedAt: -1 })
    .limit(3)
    .lean()
    .exec();

  return {
    item,
    related: relatedDocs.map((d) => toPublicContentDto(mapContentDoc(d))),
  };
}
