import { Router } from 'express';
import {
  getAdminInquiryDetails,
  listAdminInquiries,
  updateAdminInquiryStatus,
} from '../controllers/product-inquiry.controller.js';
import { authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  inquiryIdParamValidation,
  listInquiriesValidation,
  updateInquiryStatusValidation,
} from '../validators/product-inquiry.validator.js';

const adminInquiryRoutes = Router();

adminInquiryRoutes.get(
  '/',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(listInquiriesValidation),
  listAdminInquiries,
);

adminInquiryRoutes.get(
  '/:id',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(inquiryIdParamValidation),
  getAdminInquiryDetails,
);

adminInquiryRoutes.patch(
  '/:id/status',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateInquiryStatusValidation),
  updateAdminInquiryStatus,
);

export { adminInquiryRoutes };
