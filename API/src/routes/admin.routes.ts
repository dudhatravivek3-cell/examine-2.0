import { Router } from 'express';
import { getAdminProfile, getRestrictedSummary } from '../controllers/admin.controller.js';
import { authenticateAdmin, authorizeRoles } from '../middleware/auth.middleware.js';

const adminRoutes = Router();

adminRoutes.use(authenticateAdmin);

adminRoutes.get('/me', getAdminProfile);
adminRoutes.get('/restricted', authorizeRoles('super_admin'), getRestrictedSummary);

export { adminRoutes };
