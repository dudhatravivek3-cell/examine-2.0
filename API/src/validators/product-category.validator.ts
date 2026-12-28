import { RequestValidationSchemas } from '../middleware/validate.middleware.js';

const SLUG_PATTERN = /^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/;

export const listCategoriesValidation: RequestValidationSchemas = {
  query: {
    search: { type: 'string', maxLength: 100 },
    status: { type: 'string', enumValues: ['all', 'active', 'inactive'] },
    isActive: { type: 'boolean' },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 100 },
  },
};

export const categoryIdParamValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid category ID format',
    },
  },
};

export const createCategoryValidation: RequestValidationSchemas = {
  body: {
    name: { type: 'string', required: true, minLength: 2, maxLength: 80 },
    slug: {
      type: 'string',
      minLength: 2,
      maxLength: 120,
      pattern: SLUG_PATTERN,
      message: 'slug must contain only letters, numbers, and single hyphens',
    },
    description: { type: 'string', required: true, minLength: 5, maxLength: 500 },
    isActive: { type: 'boolean' },
  },
};

export const updateCategoryValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid category ID format',
    },
  },
  body: {
    name: { type: 'string', required: true, minLength: 2, maxLength: 80 },
    slug: {
      type: 'string',
      minLength: 2,
      maxLength: 120,
      pattern: SLUG_PATTERN,
      message: 'slug must contain only letters, numbers, and single hyphens',
    },
    description: { type: 'string', required: true, minLength: 5, maxLength: 500 },
    isActive: { type: 'boolean' },
  },
};

export const updateCategoryStatusValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid category ID format',
    },
  },
  body: {
    isActive: { type: 'boolean', required: true },
  },
};
