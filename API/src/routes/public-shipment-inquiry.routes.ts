import { Router } from 'express';
import { submitPublicShipmentInquiry } from '../controllers/shipment-inquiry.controller.js';
import { createInMemoryRateLimiter } from '../middleware/rate-limit.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createShipmentInquiryValidation } from '../validators/shipment-inquiry.validator.js';

const publicShipmentInquiryRoutes = Router();

const shipmentRateLimiter = createInMemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many shipment inquiries submitted. Please try again shortly.',
});

publicShipmentInquiryRoutes.post(
  '/',
  shipmentRateLimiter,
  validateRequest(createShipmentInquiryValidation),
  submitPublicShipmentInquiry,
);

export { publicShipmentInquiryRoutes };
