import { Router } from 'express';
import {
  createAdminContent,
  getAdminContentDetails,
  getAdminContentList,
  patchAdminContentStatus,
  updateAdminContent,
} from '../controllers/content.controller.js';
import { authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  contentIdParamValidation,
  createContentValidation,
  listAdminContentValidation,
  updateContentStatusValidation,
  updateContentValidation,
} from '../validators/content.validator.js';

const adminContentRoutes = Router();

adminContentRoutes.use(authorizeRoles('super_admin', 'admin', 'editor'));

adminContentRoutes.get('/', validateRequest(listAdminContentValidation), getAdminContentList);
adminContentRoutes.get('/:id', validateRequest(contentIdParamValidation), getAdminContentDetails);
adminContentRoutes.post('/', validateRequest(createContentValidation), createAdminContent);
adminContentRoutes.put('/:id', validateRequest(updateContentValidation), updateAdminContent);
adminContentRoutes.patch(
  '/:id/status',
  validateRequest(updateContentStatusValidation),
  patchAdminContentStatus,
);

export { adminContentRoutes };
