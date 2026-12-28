import { RequestValidationSchemas } from '../middleware/validate.middleware.js';

function validateIsoDate(value: unknown): string | null {
  if (typeof value !== 'string') {
    return 'entryDate must be a valid date string';
  }
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    return 'entryDate must be a valid ISO or YYYY-MM-DD date';
  }
  return null;
}

const batchBodySchema = {
  productId: {
    type: 'objectId' as const,
    required: true,
    message: 'productId must be a valid product identifier',
  },
  batchNumber: {
    type: 'string' as const,
    required: true,
    minLength: 2,
    maxLength: 60,
  },
  initialPcs: {
    type: 'number' as const,
    required: true,
    integer: true,
    min: 0,
  },
  initialCarats: {
    type: 'number' as const,
    required: true,
    min: 0,
  },
  availablePcs: {
    type: 'number' as const,
    required: true,
    integer: true,
    min: 0,
  },
  availableCarats: {
    type: 'number' as const,
    required: true,
    min: 0,
  },
  entryDate: {
    type: 'string' as const,
    required: true,
    custom: validateIsoDate,
  },
  isActive: {
    type: 'boolean' as const,
  },
  remarks: {
    type: 'string' as const,
    maxLength: 500,
  },
};

export const listBatchesValidation: RequestValidationSchemas = {
  query: {
    search: { type: 'string', maxLength: 100 },
    productId: { type: 'objectId', message: 'Invalid productId filter format' },
    status: { type: 'string', enumValues: ['all', 'active', 'inactive'] },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 100 },
  },
};

export const productBatchesValidation: RequestValidationSchemas = {
  params: {
    productId: {
      type: 'objectId',
      required: true,
      message: 'Invalid product ID format',
    },
  },
  query: {
    status: { type: 'string', enumValues: ['all', 'active', 'inactive'] },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 100 },
  },
};

export const batchIdParamValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid batch ID format',
    },
  },
};

export const createBatchValidation: RequestValidationSchemas = {
  body: batchBodySchema,
};

export const updateBatchValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid batch ID format',
    },
  },
  body: batchBodySchema,
};

export const updateBatchStatusValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid batch ID format',
    },
  },
  body: {
    isActive: {
      type: 'boolean',
      required: true,
    },
  },
};
