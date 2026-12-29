import { Router } from 'express';
import { getAdminProfile, getRestrictedSummary } from '../controllers/admin.controller.js';
import { authenticateAdmin, authorizeRoles } from '../middleware/auth.middleware.js';
import { adminContentRoutes } from './admin-content.routes.js';
import { adminInquiryRoutes } from './admin-inquiry.routes.js';
import { adminShipmentInquiryRoutes } from './admin-shipment-inquiry.routes.js';
import { inventoryBatchRoutes } from './inventory-batch.routes.js';
import { productCategoryRoutes } from './product-category.routes.js';
import { productRoutes } from './product.routes.js';

const adminRoutes = Router();

adminRoutes.use(authenticateAdmin);

adminRoutes.get('/me', getAdminProfile);
adminRoutes.get('/restricted', authorizeRoles('super_admin'), getRestrictedSummary);
adminRoutes.use('/categories', productCategoryRoutes);
adminRoutes.use('/products', productRoutes);
adminRoutes.use('/inventory', inventoryBatchRoutes);
adminRoutes.use('/inquiries', adminInquiryRoutes);
adminRoutes.use('/export-inquiries', adminShipmentInquiryRoutes);
adminRoutes.use('/content', adminContentRoutes);

export { adminRoutes };
