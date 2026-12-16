import { Router } from 'express';
import {
  downloadPrivateUpload,
  uploadDocument,
  uploadImage,
} from '../controllers/upload.controller.js';
import { authenticateAdmin, authorizeRoles } from '../middleware/auth.middleware.js';
import { createUploadMiddleware } from '../middleware/upload.middleware.js';

const uploadRoutes = Router();

uploadRoutes.use(authenticateAdmin, authorizeRoles('super_admin', 'admin', 'editor'));

uploadRoutes.post('/image', createUploadMiddleware('images'), uploadImage);
uploadRoutes.post('/document', createUploadMiddleware('documents'), uploadDocument);
uploadRoutes.get('/:category/:fileId', downloadPrivateUpload);

export { uploadRoutes };
