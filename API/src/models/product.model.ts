import { HydratedDocument, Model, Schema, Types, model } from 'mongoose';
import { baseSchemaOptions } from './base.schema.js';

export const PRODUCT_STATUSES = ['draft', 'published', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const SPECIFICATION_FIELD_TYPES = ['text', 'number', 'boolean', 'select'] as const;
export type SpecificationFieldType = (typeof SPECIFICATION_FIELD_TYPES)[number];

export const DOCUMENT_VISIBILITIES = ['public', 'private'] as const;
export type DocumentVisibility = (typeof DOCUMENT_VISIBILITIES)[number];

export interface ProductSpecificationAttributes {
  key: string;
  label: string;
  fieldType: SpecificationFieldType;
  unit: string;
  required: boolean;
  displayOrder: number;
  options: string[];
  value?: string | number | boolean | null;
}

export interface ProductMediaAttributes {
  fileId: string;
  category: 'images' | 'documents';
  title: string;
  mimeType: string;
  sizeBytes: number;
  storedAt: string;
  displayOrder: number;
  visibility?: DocumentVisibility;
}

export interface ProductAttributes {
  name: string;
  slug: string;
  categoryId: Types.ObjectId;
  shortDescription: string;
  detailedDescription: string;
  status: ProductStatus;
  availableOnRequest: boolean;
  specifications: ProductSpecificationAttributes[];
  images: ProductMediaAttributes[];
  documents: ProductMediaAttributes[];
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProductDocument = HydratedDocument<ProductAttributes>;

const productSpecificationSchema = new Schema<ProductSpecificationAttributes>(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 60,
      match: /^[a-z0-9]+(?:_[a-z0-9]+)*$/,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    fieldType: {
      type: String,
      enum: SPECIFICATION_FIELD_TYPES,
      required: true,
    },
    unit: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '',
    },
    required: {
      type: Boolean,
      required: true,
      default: false,
    },
    displayOrder: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    options: {
      type: [String],
      default: [],
    },
    value: {
      type: Schema.Types.Mixed,
      required: false,
      default: null,
    },
  },
  { _id: false },
);

const productMediaSchema = new Schema<ProductMediaAttributes>(
  {
    fileId: {
      type: String,
      required: true,
      trim: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/,
    },
    category: {
      type: String,
      enum: ['images', 'documents'],
      required: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
    },
    storedAt: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    displayOrder: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    visibility: {
      type: String,
      enum: DOCUMENT_VISIBILITIES,
      default: 'private',
    },
  },
  { _id: false },
);

const productSchema = new Schema<ProductAttributes>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 140,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'ProductCategory',
      required: true,
    },
    shortDescription: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 220,
    },
    detailedDescription: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: PRODUCT_STATUSES,
      default: 'draft',
      required: true,
    },
    availableOnRequest: {
      type: Boolean,
      default: false,
      required: true,
    },
    specifications: {
      type: [productSpecificationSchema],
      default: [],
    },
    images: {
      type: [productMediaSchema],
      default: [],
    },
    documents: {
      type: [productMediaSchema],
      default: [],
    },
  },
  {
    ...baseSchemaOptions,
  },
);

productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ categoryId: 1, status: 1 });

export const Product: Model<ProductAttributes> = model<ProductAttributes>('Product', productSchema);
