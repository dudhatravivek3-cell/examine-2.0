import { Router } from 'express';
import {
  getPublicContentDetails,
  getPublicContentImage,
  getPublicContentList,
  getPublicFaqList,
} from '../controllers/public-content.controller.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { listPublicContentValidation } from '../validators/content.validator.js';

const publicContentRoutes = Router();

publicContentRoutes.get('/faqs', getPublicFaqList);
publicContentRoutes.get('/', validateRequest(listPublicContentValidation), getPublicContentList);
publicContentRoutes.get('/:slug/media/image/:fileId', getPublicContentImage);
publicContentRoutes.get('/:slug', getPublicContentDetails);

export { publicContentRoutes };
