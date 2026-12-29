import { RequestValidationSchemas } from '../middleware/validate.middleware.js';
import {
  DOCUMENT_VISIBILITIES,
  PRODUCT_STATUSES,
  SPECIFICATION_FIELD_TYPES,
} from '../models/product.model.js';

const SLUG_PATTERN = /^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/;
const SPEC_KEY_PATTERN = /^[a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)*$/;
const SAFE_FILE_ID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/;

function validateSpecificationsArray(raw: unknown): string | null {
  if (!Array.isArray(raw)) {
    return 'specifications must be an array';
  }

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return `specifications[${i}] must be an object`;
    }

    const spec = item as Record<string, unknown>;
    if (typeof spec['label'] !== 'string' || spec['label'].trim().length === 0) {
      return `specifications[${i}].label is required`;
    }
    if (spec['label'].trim().length > 80) {
      return `specifications[${i}].label must be at most 80 characters`;
    }

    if (spec['key'] !== undefined && spec['key'] !== '') {
      if (typeof spec['key'] !== 'string' || !SPEC_KEY_PATTERN.test(spec['key'].trim())) {
        return `specifications[${i}].key must contain only letters, numbers, and underscores`;
      }
      if (spec['key'].trim().length > 60) {
        return `specifications[${i}].key must be at most 60 characters`;
      }
    }

    if (
      typeof spec['fieldType'] !== 'string' ||
      !SPECIFICATION_FIELD_TYPES.includes(
        spec['fieldType'] as (typeof SPECIFICATION_FIELD_TYPES)[number],
      )
    ) {
      return `specifications[${i}].fieldType must be one of: ${SPECIFICATION_FIELD_TYPES.join(', ')}`;
    }

    if (spec['unit'] !== undefined) {
      if (typeof spec['unit'] !== 'string' || spec['unit'].trim().length > 30) {
        return `specifications[${i}].unit must be a string up to 30 characters`;
      }
    }

    if (spec['required'] !== undefined && typeof spec['required'] !== 'boolean') {
      return `specifications[${i}].required must be a boolean`;
    }

    if (spec['displayOrder'] !== undefined) {
      if (
        typeof spec['displayOrder'] !== 'number' ||
        !Number.isInteger(spec['displayOrder']) ||
        spec['displayOrder'] < 0
      ) {
        return `specifications[${i}].displayOrder must be a non-negative integer`;
      }
    }

    if (spec['options'] !== undefined) {
      if (!Array.isArray(spec['options']) || spec['options'].length > 30) {
        return `specifications[${i}].options must be an array with at most 30 items`;
      }
      for (const opt of spec['options']) {
        if (typeof opt !== 'string' || opt.trim().length === 0 || opt.trim().length > 80) {
          return `specifications[${i}].options entries must be non-empty strings up to 80 characters`;
        }
      }
    }

    if (spec['fieldType'] === 'select') {
      const opts = Array.isArray(spec['options']) ? spec['options'] : [];
      if (opts.length === 0) {
        return `specifications[${i}].options must contain at least one option for select fields`;
      }
    }

    const value = spec['value'];
    if (value !== undefined && value !== null && value !== '') {
      if (spec['fieldType'] === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) {
        return `specifications[${i}].value must be a finite number`;
      }
      if (spec['fieldType'] === 'boolean' && typeof value !== 'boolean') {
        return `specifications[${i}].value must be a boolean`;
      }
      if (
        (spec['fieldType'] === 'text' || spec['fieldType'] === 'select') &&
        typeof value !== 'string'
      ) {
        return `specifications[${i}].value must be a string`;
      }
    }
  }

  return null;
}

function validateMediaArray(
  expectedCategory: 'images' | 'documents',
  fieldLabel: string,
): (raw: unknown) => string | null {
  return (raw: unknown): string | null => {
    if (!Array.isArray(raw)) {
      return `${fieldLabel} must be an array`;
    }

    for (let i = 0; i < raw.length; i += 1) {
      const item = raw[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return `${fieldLabel}[${i}] must be an object`;
      }

      const media = item as Record<string, unknown>;
      if (typeof media['fileId'] !== 'string' || !SAFE_FILE_ID_REGEX.test(media['fileId'].trim())) {
        return `${fieldLabel}[${i}].fileId must be a valid uploaded file identifier`;
      }

      if (media['category'] !== expectedCategory) {
        return `${fieldLabel}[${i}].category must be "${expectedCategory}"`;
      }

      if (typeof media['mimeType'] !== 'string' || media['mimeType'].trim().length === 0) {
        return `${fieldLabel}[${i}].mimeType is required`;
      }

      if (
        typeof media['sizeBytes'] !== 'number' ||
        !Number.isFinite(media['sizeBytes']) ||
        media['sizeBytes'] <= 0
      ) {
        return `${fieldLabel}[${i}].sizeBytes must be a positive number`;
      }

      if (typeof media['storedAt'] !== 'string' || media['storedAt'].trim().length === 0) {
        return `${fieldLabel}[${i}].storedAt is required`;
      }

      if (
        media['title'] !== undefined &&
        (typeof media['title'] !== 'string' || media['title'].trim().length > 120)
      ) {
        return `${fieldLabel}[${i}].title must be a string up to 120 characters`;
      }

      if (
        media['displayOrder'] !== undefined &&
        (typeof media['displayOrder'] !== 'number' ||
          !Number.isInteger(media['displayOrder']) ||
          media['displayOrder'] < 0)
      ) {
        return `${fieldLabel}[${i}].displayOrder must be a non-negative integer`;
      }

      if (
        expectedCategory === 'documents' &&
        media['visibility'] !== undefined &&
        !DOCUMENT_VISIBILITIES.includes(
          media['visibility'] as (typeof DOCUMENT_VISIBILITIES)[number],
        )
      ) {
        return `${fieldLabel}[${i}].visibility must be one of: ${DOCUMENT_VISIBILITIES.join(', ')}`;
      }
    }

    return null;
  };
}

const productBodySchema = {
  name: { type: 'string' as const, required: true, minLength: 2, maxLength: 100 },
  slug: {
    type: 'string' as const,
    minLength: 2,
    maxLength: 140,
    pattern: SLUG_PATTERN,
    message: 'slug must contain only letters, numbers, and single hyphens',
  },
  categoryId: {
    type: 'objectId' as const,
    required: true,
    message: 'categoryId must be a valid category identifier',
  },
  shortDescription: { type: 'string' as const, required: true, minLength: 5, maxLength: 220 },
  detailedDescription: { type: 'string' as const, required: true, minLength: 10, maxLength: 2000 },
  status: { type: 'string' as const, enumValues: PRODUCT_STATUSES },
  availableOnRequest: { type: 'boolean' as const },
  specifications: {
    type: 'array' as const,
    maxLength: 30,
    custom: validateSpecificationsArray,
  },
  images: {
    type: 'array' as const,
    maxLength: 10,
    custom: validateMediaArray('images', 'images'),
  },
  documents: {
    type: 'array' as const,
    maxLength: 10,
    custom: validateMediaArray('documents', 'documents'),
  },
};

export const listProductsValidation: RequestValidationSchemas = {
  query: {
    search: { type: 'string', maxLength: 100 },
    categoryId: { type: 'objectId', message: 'Invalid categoryId filter format' },
    status: { type: 'string', enumValues: ['all', ...PRODUCT_STATUSES] },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 100 },
  },
};

export const productIdParamValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid product ID format',
    },
  },
};

export const createProductValidation: RequestValidationSchemas = {
  body: productBodySchema,
};

export const updateProductValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid product ID format',
    },
  },
  body: productBodySchema,
};

export const updateProductStatusValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid product ID format',
    },
  },
  body: {
    status: { type: 'string', required: true, enumValues: PRODUCT_STATUSES },
  },
};
