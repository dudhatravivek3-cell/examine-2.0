import { Router } from 'express';
import {
  getAdminShipmentInquiryDetails,
  listAdminShipmentInquiries,
  patchAdminShipmentInquiry,
  patchAdminShipmentInquiryStatus,
} from '../controllers/shipment-inquiry.controller.js';
import { authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  listShipmentInquiriesValidation,
  shipmentInquiryIdParamValidation,
  updateShipmentInquiryStatusValidation,
  updateShipmentInquiryValidation,
} from '../validators/shipment-inquiry.validator.js';

const adminShipmentInquiryRoutes = Router();

adminShipmentInquiryRoutes.get(
  '/',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(listShipmentInquiriesValidation),
  listAdminShipmentInquiries,
);

adminShipmentInquiryRoutes.get(
  '/:id',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(shipmentInquiryIdParamValidation),
  getAdminShipmentInquiryDetails,
);

adminShipmentInquiryRoutes.patch(
  '/:id',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateShipmentInquiryValidation),
  patchAdminShipmentInquiry,
);

adminShipmentInquiryRoutes.patch(
  '/:id/status',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateShipmentInquiryStatusValidation),
  patchAdminShipmentInquiryStatus,
);

export { adminShipmentInquiryRoutes };
