import { HydratedDocument, Model, Schema, Types, model } from 'mongoose';
import { baseSchemaOptions } from './base.schema.js';

export const CONTENT_TYPES = ['blog', 'knowledge', 'commodity_guide', 'faq'] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const CONTENT_STATUSES = ['draft', 'published', 'archived'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export interface ContentImageAttributes {
  fileId: string;
  mimeType: string;
  sizeBytes: number;
  storedAt: string;
  alt: string;
}

export interface ContentItemAttributes {
  title: string;
  slug: string;
  contentType: ContentType;
  excerpt: string;
  body: string;
  featuredImage: ContentImageAttributes | null;
  categoryId: Types.ObjectId | null;
  relatedProductIds: Types.ObjectId[];
  tags: string[];
  author: string;
  status: ContentStatus;
  displayOrder: number;
  publishedAt: Date | null;
  seoTitle: string;
  seoDescription: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ContentItemDocument = HydratedDocument<ContentItemAttributes>;

const contentImageSchema = new Schema<ContentImageAttributes>(
  {
    fileId: {
      type: String,
      required: true,
      trim: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/,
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
    alt: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
  },
  { _id: false },
);

const contentItemSchema = new Schema<ContentItemAttributes>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 180,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    contentType: {
      type: String,
      enum: CONTENT_TYPES,
      required: true,
      default: 'knowledge',
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    body: {
      type: String,
      required: true,
      maxlength: 50000,
    },
    featuredImage: {
      type: contentImageSchema,
      default: null,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'ProductCategory',
      default: null,
    },
    relatedProductIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    author: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      required: true,
      default: 'draft',
    },
    displayOrder: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    seoTitle: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    seoDescription: {
      type: String,
      trim: true,
      maxlength: 260,
      default: '',
    },
  },
  {
    ...baseSchemaOptions,
  },
);

contentItemSchema.index({ contentType: 1, status: 1, displayOrder: 1, publishedAt: -1 });
contentItemSchema.index({ categoryId: 1, status: 1 });
contentItemSchema.index({ relatedProductIds: 1, status: 1 });

export const ContentItem: Model<ContentItemAttributes> = model<ContentItemAttributes>(
  'ContentItem',
  contentItemSchema,
);
