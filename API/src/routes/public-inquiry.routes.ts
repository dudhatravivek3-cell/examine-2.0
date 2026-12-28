import { Router } from 'express';
import { submitPublicInquiry } from '../controllers/product-inquiry.controller.js';
import { createInMemoryRateLimiter } from '../middleware/rate-limit.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createInquiryValidation } from '../validators/product-inquiry.validator.js';

const publicInquiryRoutes = Router();

const inquiryRateLimiter = createInMemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many inquiries submitted. Please wait a few minutes and try again.',
});

publicInquiryRoutes.post(
  '/',
  inquiryRateLimiter,
  validateRequest(createInquiryValidation),
  submitPublicInquiry,
);

export { publicInquiryRoutes };
