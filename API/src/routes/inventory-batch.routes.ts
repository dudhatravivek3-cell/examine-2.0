import { Router } from 'express';
import {
  createBatch,
  getBatchDetails,
  listBatches,
  listProductBatches,
  listProductSummaries,
  updateBatch,
  updateBatchStatus,
} from '../controllers/inventory-batch.controller.js';
import { authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  batchIdParamValidation,
  createBatchValidation,
  listBatchesValidation,
  productBatchesValidation,
  updateBatchStatusValidation,
  updateBatchValidation,
} from '../validators/inventory-batch.validator.js';

const inventoryBatchRoutes = Router();

inventoryBatchRoutes.get(
  '/batches',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(listBatchesValidation),
  listBatches,
);

inventoryBatchRoutes.get(
  '/batches/:id',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(batchIdParamValidation),
  getBatchDetails,
);

inventoryBatchRoutes.post(
  '/batches',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(createBatchValidation),
  createBatch,
);

inventoryBatchRoutes.put(
  '/batches/:id',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateBatchValidation),
  updateBatch,
);

inventoryBatchRoutes.patch(
  '/batches/:id/status',
  authorizeRoles('super_admin', 'admin'),
  validateRequest(updateBatchStatusValidation),
  updateBatchStatus,
);

inventoryBatchRoutes.get(
  '/products/summaries',
  authorizeRoles('super_admin', 'admin', 'editor'),
  listProductSummaries,
);

inventoryBatchRoutes.get(
  '/products/:productId/batches',
  authorizeRoles('super_admin', 'admin', 'editor'),
  validateRequest(productBatchesValidation),
  listProductBatches,
);

export { inventoryBatchRoutes };
