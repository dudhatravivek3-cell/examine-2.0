import { HydratedDocument, Model, Schema, model } from 'mongoose';
import { baseSchemaOptions } from './base.schema.js';

export interface ProductCategoryAttributes {
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProductCategoryDocument = HydratedDocument<ProductCategoryAttributes>;

const productCategorySchema = new Schema<ProductCategoryAttributes>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 500,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    ...baseSchemaOptions,
  },
);

productCategorySchema.index({ isActive: 1, createdAt: -1 });

export const ProductCategory: Model<ProductCategoryAttributes> = model<ProductCategoryAttributes>(
  'ProductCategory',
  productCategorySchema,
);
