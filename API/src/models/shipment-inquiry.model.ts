import { HydratedDocument, Model, Schema, model } from 'mongoose';
import { baseSchemaOptions } from './base.schema.js';

export const SHIPMENT_INQUIRY_STATUSES = [
  'new',
  'reviewing',
  'quoted',
  'approved',
  'rejected',
  'closed',
] as const;
export type ShipmentInquiryStatus = (typeof SHIPMENT_INQUIRY_STATUSES)[number];

export interface ShipmentInquiryAttributes {
  referenceCode: string;
  contactName: string;
  companyName: string;
  email: string;
  phone: string;
  country: string;
  productName: string;
  quantity: number;
  unit: string;
  origin: string;
  destination: string;
  expectedShipmentDate?: Date | null;
  requiredServices: string[];
  additionalRequirements: string;
  status: ShipmentInquiryStatus;
  internalRemarks: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ShipmentInquiryDocument = HydratedDocument<ShipmentInquiryAttributes>;

const shipmentInquirySchema = new Schema<ShipmentInquiryAttributes>(
  {
    referenceCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 32,
    },
    contactName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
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
    productName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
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
    origin: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    destination: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    expectedShipmentDate: {
      type: Date,
      required: false,
      default: null,
    },
    requiredServices: {
      type: [String],
      default: [],
    },
    additionalRequirements: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    status: {
      type: String,
      enum: SHIPMENT_INQUIRY_STATUSES,
      default: 'new',
      required: true,
    },
    internalRemarks: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
  },
  {
    ...baseSchemaOptions,
  },
);

shipmentInquirySchema.index({ status: 1, createdAt: -1 });
shipmentInquirySchema.index({ country: 1, status: 1 });
shipmentInquirySchema.index({ productName: 1, createdAt: -1 });

export const ShipmentInquiry: Model<ShipmentInquiryAttributes> = model<ShipmentInquiryAttributes>(
  'ShipmentInquiry',
  shipmentInquirySchema,
);
