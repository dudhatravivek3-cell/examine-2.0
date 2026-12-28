import { randomBytes } from 'node:crypto';
import { InquiryStatus, ProductInquiry } from '../models/product-inquiry.model.js';
import { Product } from '../models/product.model.js';
import { AppError } from '../utils/app-error.js';

export type InquiryStatusFilter = 'all' | InquiryStatus;

export interface ProductInquiryRecord {
  readonly id: string;
  readonly referenceCode: string;
  readonly productId: string;
  readonly productName: string;
  readonly name: string;
  readonly company: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly quantity: number;
  readonly unit: string;
  readonly message: string;
  readonly status: InquiryStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateInquiryInput {
  readonly productId: string;
  readonly name: string;
  readonly company?: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly quantity: number;
  readonly unit: string;
  readonly message?: string;
}

export interface ListInquiriesQuery {
  readonly search?: string;
  readonly status?: InquiryStatusFilter;
  readonly productId?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface ListInquiriesResult {
  readonly items: readonly ProductInquiryRecord[];
  readonly meta: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNextPage: boolean;
    readonly hasPrevPage: boolean;
    readonly status: InquiryStatusFilter;
    readonly productId: string;
    readonly search: string;
  };
}

export interface ProductInquiryRepository {
  findPublishedProductById(id: string): Promise<{ id: string; name: string } | null>;
  existsByReferenceCode(referenceCode: string): Promise<boolean>;
  create(data: {
    referenceCode: string;
    productId: string;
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
  }): Promise<ProductInquiryRecord>;
  list(params: {
    search: string;
    status?: InquiryStatus;
    productId?: string;
    page: number;
    limit: number;
  }): Promise<{ items: ProductInquiryRecord[]; total: number }>;
  findById(id: string): Promise<ProductInquiryRecord | null>;
  updateStatusById(id: string, status: InquiryStatus): Promise<ProductInquiryRecord | null>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function generateReferenceCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = randomBytes(3).toString('hex').toUpperCase();
  return `INQ-${datePart}-${randomPart}`;
}

function mapDoc(doc: {
  _id: unknown;
  referenceCode: string;
  productId: unknown;
  productName: string;
  name: string;
  company?: string;
  email: string;
  phone: string;
  country: string;
  quantity: number;
  unit: string;
  message?: string;
  status: InquiryStatus;
  createdAt?: Date;
  updatedAt?: Date;
}): ProductInquiryRecord {
  return {
    id: String(doc._id),
    referenceCode: doc.referenceCode,
    productId: String(doc.productId),
    productName: doc.productName,
    name: doc.name,
    company: doc.company ?? '',
    email: doc.email,
    phone: doc.phone,
    country: doc.country,
    quantity: doc.quantity,
    unit: doc.unit,
    message: doc.message ?? '',
    status: doc.status,
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

const mongooseInquiryRepository: ProductInquiryRepository = {
  async findPublishedProductById(id) {
    const doc = await Product.findOne({ _id: id, status: 'published' })
      .select('_id name')
      .lean()
      .exec();
    return doc ? { id: String(doc._id), name: doc.name } : null;
  },

  async existsByReferenceCode(referenceCode) {
    const count = await ProductInquiry.countDocuments({ referenceCode }).exec();
    return count > 0;
  },

  async create(data) {
    const doc = await ProductInquiry.create(data);
    return mapDoc(doc);
  },

  async list({ search, status, productId, page, limit }) {
    const filter: Record<string, unknown> = {};
    if (status) {
      filter['status'] = status;
    }
    if (productId) {
      filter['productId'] = productId;
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter['$or'] = [
        { referenceCode: regex },
        { name: regex },
        { email: regex },
        { company: regex },
        { productName: regex },
        { country: regex },
      ];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      ProductInquiry.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      ProductInquiry.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((doc) => mapDoc(doc)),
      total,
    };
  },

  async findById(id) {
    const doc = await ProductInquiry.findById(id).lean().exec();
    return doc ? mapDoc(doc) : null;
  },

  async updateStatusById(id, status) {
    const doc = await ProductInquiry.findByIdAndUpdate(
      id,
      { $set: { status } },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();
    return doc ? mapDoc(doc) : null;
  },
};

export async function createProductInquiry(
  input: CreateInquiryInput,
  repo: ProductInquiryRepository = mongooseInquiryRepository,
): Promise<{ referenceCode: string; productName: string; createdAt: Date }> {
  const product = await repo.findPublishedProductById(input.productId);
  if (!product) {
    throw AppError.validation('Request validation failed', [
      { field: 'productId', message: 'Selected product is unavailable or does not exist' },
    ]);
  }

  let referenceCode = generateReferenceCode();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const exists = await repo.existsByReferenceCode(referenceCode);
    if (!exists) {
      break;
    }
    referenceCode = generateReferenceCode();
  }

  const created = await repo.create({
    referenceCode,
    productId: product.id,
    productName: product.name,
    name: input.name.trim(),
    company: input.company?.trim() ?? '',
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    country: input.country.trim(),
    quantity: input.quantity,
    unit: input.unit.trim(),
    message: input.message?.trim() ?? '',
    status: 'new',
  });

  return {
    referenceCode: created.referenceCode,
    productName: created.productName,
    createdAt: created.createdAt,
  };
}

export async function listProductInquiries(
  query: ListInquiriesQuery,
  repo: ProductInquiryRepository = mongooseInquiryRepository,
): Promise<ListInquiriesResult> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const search = query.search?.trim() ?? '';
  const statusFilter: InquiryStatusFilter = query.status ?? 'all';
  const status = statusFilter === 'all' ? undefined : statusFilter;

  const { items, total } = await repo.list({
    search,
    status,
    productId: query.productId,
    page,
    limit,
  });

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
      status: statusFilter,
      productId: query.productId ?? '',
      search,
    },
  };
}

export async function getProductInquiryById(
  id: string,
  repo: ProductInquiryRepository = mongooseInquiryRepository,
): Promise<ProductInquiryRecord> {
  const inquiry = await repo.findById(id);
  if (!inquiry) {
    throw AppError.notFound('Product inquiry not found');
  }
  return inquiry;
}

export async function setProductInquiryStatus(
  id: string,
  status: InquiryStatus,
  repo: ProductInquiryRepository = mongooseInquiryRepository,
): Promise<ProductInquiryRecord> {
  const updated = await repo.updateStatusById(id, status);
  if (!updated) {
    throw AppError.notFound('Product inquiry not found');
  }
  return updated;
}
