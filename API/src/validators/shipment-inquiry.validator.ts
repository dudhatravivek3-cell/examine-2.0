import { RequestValidationSchemas } from '../middleware/validate.middleware.js';
import { SHIPMENT_INQUIRY_STATUSES } from '../models/shipment-inquiry.model.js';

function validateOptionalDate(value: unknown): string | null {
  if (typeof value !== 'string') {
    return 'expectedShipmentDate must be a valid date string';
  }
  if (Number.isNaN(Date.parse(value))) {
    return 'expectedShipmentDate must be a valid ISO or YYYY-MM-DD date';
  }
  return null;
}

function validateServicesArray(value: unknown): string | null {
  if (!Array.isArray(value)) {
    return 'requiredServices must be an array';
  }
  for (const item of value) {
    if (typeof item !== 'string' || item.trim().length === 0 || item.trim().length > 80) {
      return 'requiredServices entries must be non-empty strings up to 80 characters';
    }
  }
  return null;
}

export const createShipmentInquiryValidation: RequestValidationSchemas = {
  body: {
    contactName: { type: 'string', required: true, minLength: 2, maxLength: 100 },
    companyName: { type: 'string', required: true, minLength: 2, maxLength: 120 },
    email: { type: 'email', required: true, maxLength: 160 },
    phone: { type: 'string', required: true, minLength: 6, maxLength: 30 },
    country: { type: 'string', required: true, minLength: 2, maxLength: 80 },
    productName: { type: 'string', required: true, minLength: 2, maxLength: 120 },
    quantity: {
      type: 'number',
      required: true,
      min: 0.01,
      max: 1_000_000_000,
      message: 'quantity must be a positive number',
    },
    unit: { type: 'string', required: true, minLength: 1, maxLength: 30 },
    origin: { type: 'string', required: true, minLength: 2, maxLength: 120 },
    destination: { type: 'string', required: true, minLength: 2, maxLength: 120 },
    expectedShipmentDate: {
      type: 'string',
      custom: validateOptionalDate,
    },
    requiredServices: {
      type: 'array',
      maxLength: 20,
      custom: validateServicesArray,
    },
    additionalRequirements: { type: 'string', maxLength: 2000 },
    website: {
      type: 'string',
      maxLength: 200,
      custom: (value) =>
        typeof value === 'string' && value.trim().length > 0 ? 'Invalid inquiry submission' : null,
    },
  },
};

export const listShipmentInquiriesValidation: RequestValidationSchemas = {
  query: {
    search: { type: 'string', maxLength: 100 },
    status: { type: 'string', enumValues: ['all', ...SHIPMENT_INQUIRY_STATUSES] },
    country: { type: 'string', maxLength: 80 },
    page: { type: 'number', integer: true, min: 1, max: 10000 },
    limit: { type: 'number', integer: true, min: 1, max: 100 },
  },
};

export const shipmentInquiryIdParamValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid shipment inquiry ID format',
    },
  },
};

export const updateShipmentInquiryValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid shipment inquiry ID format',
    },
  },
  body: {
    status: { type: 'string', enumValues: SHIPMENT_INQUIRY_STATUSES },
    internalRemarks: { type: 'string', trim: true, maxLength: 2000 },
  },
};

export const updateShipmentInquiryStatusValidation: RequestValidationSchemas = {
  params: {
    id: {
      type: 'objectId',
      required: true,
      message: 'Invalid shipment inquiry ID format',
    },
  },
  body: {
    status: { type: 'string', required: true, enumValues: SHIPMENT_INQUIRY_STATUSES },
  },
};
