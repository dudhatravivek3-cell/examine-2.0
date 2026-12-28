import { Router } from 'express';
import {
  getPublicProductDetails,
  getPublicProductMedia,
  listPublicCategories,
  listPublicProducts,
} from '../controllers/public-product.controller.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const publicProductRoutes = Router();

publicProductRoutes.get('/categories', listPublicCategories);

publicProductRoutes.get(
  '/',
  validateRequest({
    query: {
      search: { type: 'string', maxLength: 100 },
      categoryId: { type: 'objectId', message: 'Invalid categoryId filter format' },
      page: { type: 'number', integer: true, min: 1, max: 10000 },
      limit: { type: 'number', integer: true, min: 1, max: 100 },
    },
  }),
  listPublicProducts,
);

publicProductRoutes.get('/:slugOrId/media/:category/:fileId', getPublicProductMedia);
publicProductRoutes.get('/:slugOrId', getPublicProductDetails);

export { publicProductRoutes };
