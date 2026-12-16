import { HydratedDocument, Model, Schema, model } from 'mongoose';
import { baseSchemaOptions } from './base.schema.js';

export const ADMIN_ROLES = ['super_admin', 'admin', 'editor'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface AdminUserAttributes {
  name: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt?: Date;
}

export type AdminUserDocument = HydratedDocument<AdminUserAttributes>;

const adminUserSchema = new Schema<AdminUserAttributes>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ADMIN_ROLES,
      default: 'admin',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    lastLoginAt: {
      type: Date,
      required: false,
    },
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = ret['_id'];
        delete ret['_id'];
        delete ret['passwordHash'];
        return ret;
      },
    },
  },
);

export const AdminUser: Model<AdminUserAttributes> = model<AdminUserAttributes>(
  'AdminUser',
  adminUserSchema,
);
