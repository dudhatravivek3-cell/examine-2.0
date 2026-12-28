import { HydratedDocument, Model, Schema, Types, model } from 'mongoose';
import { baseSchemaOptions } from './base.schema.js';

export const INQUIRY_STATUSES = ['new', 'reviewed', 'closed'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export interface ProductInquiryAttributes {
  referenceCode: string;
  productId: Types.ObjectId;
  productName: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  quantity: number;
  unit: string;
  message: string;
  status: InquiryStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProductInquiryDocument = HydratedDocument<ProductInquiryAttributes>;

const productInquirySchema = new Schema<ProductInquiryAttributes>(
  {
    referenceCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 32,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    company: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      minlength: 6,
      maxlength: 30,
    },
    country: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.01,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 30,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    status: {
      type: String,
      enum: INQUIRY_STATUSES,
      default: 'new',
      required: true,
    },
  },
  {
    ...baseSchemaOptions,
  },
);

productInquirySchema.index({ status: 1, createdAt: -1 });
productInquirySchema.index({ productId: 1, createdAt: -1 });

export const ProductInquiry: Model<ProductInquiryAttributes> = model<ProductInquiryAttributes>(
  'ProductInquiry',
  productInquirySchema,
);
