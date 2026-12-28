import { Router } from 'express';
import {
  createCategory,
  getCategoryDetails,
  listCategories,
  updateCategory,
  updateCategoryStatus,
} from '../controllers/product-category.controller.js';
import { authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  categoryIdParamValidation,
  createCategoryValidation,
  listCategoriesValidation,
  updateCategoryStatusValidation,
  updateCategoryValidation,
} from '../validators/product-category.validator.js';

const productCategoryRoutes = Router();

productCategoryRoutes.get(
  '/',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(listCategoriesValidation),
  listCategories,
);

productCategoryRoutes.get(
  '/:id',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(categoryIdParamValidation),
  getCategoryDetails,
);

productCategoryRoutes.post(
  '/',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(createCategoryValidation),
  createCategory,
);

productCategoryRoutes.put(
  '/:id',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateCategoryValidation),
  updateCategory,
);

productCategoryRoutes.patch(
  '/:id/status',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateCategoryStatusValidation),
  updateCategoryStatus,
);

export { productCategoryRoutes };
