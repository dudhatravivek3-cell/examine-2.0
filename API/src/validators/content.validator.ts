import { RequestValidationSchemas } from '../middleware/validate.middleware.js';
import { CONTENT_STATUSES, CONTENT_TYPES } from '../models/content.model.js';

const SLUG_PATTERN = /^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const SAFE_FILE_ID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/;

function validateFeaturedImage(raw: unknown): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return 'featuredImage must be an object or null';
  }
  const img = raw as Record<string, unknown>;
  if (typeof img['fileId'] !== 'string' || !SAFE_FILE_ID_REGEX.test(img['fileId'].trim())) {
    return 'featuredImage.fileId must be a valid uploaded file identifier';
  }
  if (typeof img['mimeType'] !== 'string' || !img['mimeType'].startsWith('image/')) {
    return 'featuredImage.mimeType must be a valid image MIME type';
  }
  if (typeof img['sizeBytes'] !== 'number' || !Number.isFinite(img['sizeBytes']) || img['sizeBytes'] <= 0) {
    return 'featuredImage.sizeBytes must be a positive number';
  }
  if (typeof img['storedAt'] !== 'string' || img['storedAt'].trim().length === 0) {
    return 'featuredImage.storedAt is required';
  }
  if (img['alt'] !== undefined && (typeof img['alt'] !== 'string' || img['alt'].length > 160)) {
    return 'featuredImage.alt must be a string up to 160 characters';
  }
  return null;
}

function validateRelatedProductIds(raw: unknown): string | null {
  if (!Array.isArray(raw)) {
    return 'relatedProductIds must be an array';
  }
  if (raw.length > 20) {
    return 'relatedProductIds cannot exceed 20 items';
  }
  for (let i = 0; i < raw.length; i += 1) {
    if (typeof raw[i] !== 'string' || !OBJECT_ID_REGEX.test(raw[i].trim())) {
      return `relatedProductIds[${i}] must be a valid product ID`;
    }
  }
  return null;
}

function validateTags(raw: unknown): string | null {
  if (!Array.isArray(raw)) {
    return 'tags must be an array';
  }
  if (raw.length > 15) {
    return 'tags cannot exceed 15 items';
  }
  for (let i = 0; i < raw.length; i += 1) {
    if (typeof raw[i] !== 'string' || raw[i].trim().length === 0 || raw[i].trim().length > 40) {
      return `tags[${i}] must be a non-empty string up to 40 characters`;
    }
  }
  return null;
}

const contentBodySchema = {
  title: { type: 'string' as const, required: true, minLength: 3, maxLength: 160 },
  slug: {
    type: 'string' as const,
    minLength: 2,
    maxLength: 180,
    pattern: SLUG_PATTERN,
    message: 'slug must contain only letters, numbers, and single hyphens',
  },
  contentType: { type: 'string' as const, required: true, enumValues: CONTENT_TYPES },
  excerpt: { type: 'string' as const, maxLength: 400 },
  body: { type: 'string' as const, required: true, minLength: 1, maxLength: 50000 },
  featuredImage: { type: 'object' as const, custom: validateFeaturedImage },
  categoryId: { type: 'objectId' as const, message: 'categoryId must be a valid category ID' },
  relatedProductIds: { type: 'array' as const, custom: validateRelatedProductIds },
  tags: { type: 'array' as const, custom: validateTags },
  author: { type: 'string' as const, maxLength: 100 },
  status: { type: 'string' as const, enumValues: CONTENT_STATUSES },
  displayOrder: { type: 'number' as const, integer: true, min: 0, max: 10000 },
  seoTitle: { type: 'string' as const, maxLength: 120 },
  seoDescription: { type: 'string' as const, maxLength: 260 },
};

export const listAdminContentValidation: RequestValidationSchemas = {
  query: {
    search: { type: 'string', maxLength: 100 },
    contentType: { type: 'string', enumValues: ['all', ...CONTENT_TYPES] },
    status: { type: 'string', enumValues: ['all', ...CONTENT_STATUSES] },
    categoryId: { type: 'objectId', message: 'Invalid categoryId filter format' },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 100 },
  },
};

export const listPublicContentValidation: RequestValidationSchemas = {
  query: {
    search: { type: 'string', maxLength: 100 },
    contentType: { type: 'string', enumValues: ['all', ...CONTENT_TYPES] },
    categoryId: { type: 'objectId', message: 'Invalid categoryId filter format' },
    productId: { type: 'objectId', message: 'Invalid productId filter format' },
    tag: { type: 'string', maxLength: 40 },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 50 },
  },
};

export const contentIdParamValidation: RequestValidationSchemas = {
  params: {
    id: { type: 'objectId', required: true, message: 'Invalid content ID format' },
  },
};

export const createContentValidation: RequestValidationSchemas = {
  body: contentBodySchema,
};

export const updateContentValidation: RequestValidationSchemas = {
  params: {
    id: { type: 'objectId', required: true, message: 'Invalid content ID format' },
  },
  body: contentBodySchema,
};

export const updateContentStatusValidation: RequestValidationSchemas = {
  params: {
    id: { type: 'objectId', required: true, message: 'Invalid content ID format' },
  },
  body: {
    status: { type: 'string', required: true, enumValues: CONTENT_STATUSES },
  },
};
