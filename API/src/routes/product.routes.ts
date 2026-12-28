import { Router } from 'express';
import {
  createAdminProduct,
  getAdminProductDetails,
  listAdminProducts,
  updateAdminProduct,
  updateAdminProductStatus,
} from '../controllers/product.controller.js';
import { authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createProductValidation,
  listProductsValidation,
  productIdParamValidation,
  updateProductStatusValidation,
  updateProductValidation,
} from '../validators/product.validator.js';

const productRoutes = Router();

productRoutes.get(
  '/',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(listProductsValidation),
  listAdminProducts,
);

productRoutes.get(
  '/:id',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(productIdParamValidation),
  getAdminProductDetails,
);

productRoutes.post(
  '/',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(createProductValidation),
  createAdminProduct,
);

productRoutes.put(
  '/:id',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateProductValidation),
  updateAdminProduct,
);

productRoutes.patch(
  '/:id/status',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateProductStatusValidation),
  updateAdminProductStatus,
);

export { productRoutes };
