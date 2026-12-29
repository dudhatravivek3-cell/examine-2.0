import { Router } from 'express';
import { getSitemapXml } from '../controllers/sitemap.controller.js';
import { adminRoutes } from './admin.routes.js';
import { authRoutes } from './auth.routes.js';
import { healthRoutes } from './health.routes.js';
import { publicContentRoutes } from './public-content.routes.js';
import { publicInquiryRoutes } from './public-inquiry.routes.js';
import { publicProductRoutes } from './public-product.routes.js';
import { publicShipmentInquiryRoutes } from './public-shipment-inquiry.routes.js';
import { uploadRoutes } from './upload.routes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/uploads', uploadRoutes);
apiRouter.use('/products', publicProductRoutes);
apiRouter.use('/inquiries', publicInquiryRoutes);
apiRouter.use('/export-inquiries', publicShipmentInquiryRoutes);
apiRouter.use('/content', publicContentRoutes);
apiRouter.get('/sitemap.xml', getSitemapXml);

export { apiRouter };
