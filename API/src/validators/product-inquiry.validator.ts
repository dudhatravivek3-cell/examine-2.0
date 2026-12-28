import { RequestValidationSchemas } from '../middleware/validate.middleware.js';
import { INQUIRY_STATUSES } from '../models/product-inquiry.model.js';

export const createInquiryValidation: RequestValidationSchemas = {
  body: {
    productId: {
      type: 'objectId',
      required: true,
      message: 'Please select a valid product',
    },
    name: { type: 'string', required: true, minLength: 2, maxLength: 100 },
    company: { type: 'string', maxLength: 120 },
    email: { type: 'email', required: true, maxLength: 160 },
    phone: { type: 'string', required: true, minLength: 6, maxLength: 30 },
    country: { type: 'string', required: true, minLength: 2, maxLength: 80 },
    quantity: {
      type: 'number',
      required: true,
      min: 0.01,
      max: 1_000_000_000,
      message: 'Quantity must be a positive number',
    },
    unit: { type: 'string', required: true, minLength: 1, maxLength: 30 },
    message: { type: 'string', maxLength: 2000 },
    website: {
      type: 'string',
      maxLength: 200,
      custom: (value) =>
        typeof value === 'string' && value.trim().length > 0 ? 'Invalid inquiry submission' : null,
    },
  },
};

export const listInquiriesValidation: RequestValidationSchemas = {
  query: {
    search: { type: 'string', maxLength: 100 },
    status: { type: 'string', enumValues: ['all', ...INQUIRY_STATUSES] },
    productId: { type: 'objectId', message: 'Invalid productId filter format' },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 100 },
  },
};

export const inquiryIdParamValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid inquiry ID format',
    },
  },
};

export const updateInquiryStatusValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid inquiry ID format',
    },
  },
  body: {
    status: { type: 'string', required: true, enumValues: INQUIRY_STATUSES },
  },
};
