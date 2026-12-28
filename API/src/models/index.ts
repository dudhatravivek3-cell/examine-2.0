/**
 * Central model registry for EXAMINE V2.
 */
export { baseSchemaOptions } from './base.schema.js';
export { ADMIN_ROLES, AdminUser } from './admin-user.model.js';
export type { AdminRole, AdminUserAttributes, AdminUserDocument } from './admin-user.model.js';
export { ProductCategory } from './product-category.model.js';
export type {
  ProductCategoryAttributes,
  ProductCategoryDocument,
} from './product-category.model.js';
export { PRODUCT_STATUSES, SPECIFICATION_FIELD_TYPES, Product } from './product.model.js';
export type {
  ProductAttributes,
  ProductDocument,
  ProductMediaAttributes,
  ProductSpecificationAttributes,
  ProductStatus,
  SpecificationFieldType,
} from './product.model.js';
export { InventoryBatch } from './inventory-batch.model.js';
export type {
  InventoryBatchAttributes,
  InventoryBatchDocument,
} from './inventory-batch.model.js';
export { INQUIRY_STATUSES, ProductInquiry } from './product-inquiry.model.js';
export type {
  InquiryStatus,
  ProductInquiryAttributes,
  ProductInquiryDocument,
} from './product-inquiry.model.js';
export { SHIPMENT_INQUIRY_STATUSES, ShipmentInquiry } from './shipment-inquiry.model.js';
export type {
  ShipmentInquiryAttributes,
  ShipmentInquiryDocument,
  ShipmentInquiryStatus,
} from './shipment-inquiry.model.js';
