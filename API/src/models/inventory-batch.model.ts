import { HydratedDocument, Model, Schema, Types, model } from 'mongoose';
import { baseSchemaOptions } from './base.schema.js';

export interface InventoryBatchAttributes {
  productId: Types.ObjectId;
  batchNumber: string;
  initialPcs: number;
  initialCarats: number;
  availablePcs: number;
  availableCarats: number;
  entryDate: Date;
  isActive: boolean;
  remarks: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type InventoryBatchDocument = HydratedDocument<InventoryBatchAttributes>;

const inventoryBatchSchema = new Schema<InventoryBatchAttributes>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    batchNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    initialPcs: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'initialPcs must be an integer',
      },
    },
    initialCarats: {
      type: Number,
      required: true,
      min: 0,
    },
    availablePcs: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'availablePcs must be an integer',
      },
    },
    availableCarats: {
      type: Number,
      required: true,
      min: 0,
    },
    entryDate: {
      type: Date,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    ...baseSchemaOptions,
  },
);

inventoryBatchSchema.index({ productId: 1, isActive: 1 });
inventoryBatchSchema.index({ entryDate: -1, createdAt: -1 });

export const InventoryBatch: Model<InventoryBatchAttributes> = model<InventoryBatchAttributes>(
  'InventoryBatch',
  inventoryBatchSchema,
);
