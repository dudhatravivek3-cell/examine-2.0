import { randomBytes } from 'node:crypto';
import {
  ShipmentInquiry,
  ShipmentInquiryStatus,
} from '../models/shipment-inquiry.model.js';
import { AppError } from '../utils/app-error.js';

export type ShipmentInquiryStatusFilter = 'all' | ShipmentInquiryStatus;

export interface ShipmentInquiryRecord {
  readonly id: string;
  readonly referenceCode: string;
  readonly contactName: string;
  readonly companyName: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unit: string;
  readonly origin: string;
  readonly destination: string;
  readonly expectedShipmentDate: Date | null;
  readonly requiredServices: readonly string[];
  readonly additionalRequirements: string;
  readonly status: ShipmentInquiryStatus;
  readonly internalRemarks: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateShipmentInquiryInput {
  readonly contactName: string;
  readonly companyName: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unit: string;
  readonly origin: string;
  readonly destination: string;
  readonly expectedShipmentDate?: string;
  readonly requiredServices?: readonly string[];
  readonly additionalRequirements?: string;
}

export interface ListShipmentInquiriesQuery {
  readonly search?: string;
  readonly status?: ShipmentInquiryStatusFilter;
  readonly country?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface ListShipmentInquiriesResult {
  readonly items: readonly ShipmentInquiryRecord[];
  readonly meta: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNextPage: boolean;
    readonly hasPrevPage: boolean;
    readonly status: ShipmentInquiryStatusFilter;
    readonly country: string;
    readonly search: string;
  };
}

export interface ShipmentInquiryRepository {
  existsByReferenceCode(referenceCode: string): Promise<boolean>;
  create(data: Omit<ShipmentInquiryRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<ShipmentInquiryRecord>;
  list(params: {
    search: string;
    status?: ShipmentInquiryStatus;
    country: string;
    page: number;
    limit: number;
  }): Promise<{ items: ShipmentInquiryRecord[]; total: number }>;
  findById(id: string): Promise<ShipmentInquiryRecord | null>;
  updateById(
    id: string,
    patch: { status?: ShipmentInquiryStatus; internalRemarks?: string },
  ): Promise<ShipmentInquiryRecord | null>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function generateReferenceCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = randomBytes(3).toString('hex').toUpperCase();
  return `SHP-${datePart}-${randomPart}`;
}

function mapDoc(doc: {
  _id: unknown;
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
  requiredServices?: readonly string[];
  additionalRequirements?: string;
  status: ShipmentInquiryStatus;
  internalRemarks?: string;
  createdAt?: Date;
  updatedAt?: Date;
}): ShipmentInquiryRecord {
  return {
    id: String(doc._id),
    referenceCode: doc.referenceCode,
    contactName: doc.contactName,
    companyName: doc.companyName,
    email: doc.email,
    phone: doc.phone,
    country: doc.country,
    productName: doc.productName,
    quantity: doc.quantity,
    unit: doc.unit,
    origin: doc.origin,
    destination: doc.destination,
    expectedShipmentDate: doc.expectedShipmentDate ?? null,
    requiredServices: [...(doc.requiredServices ?? [])],
    additionalRequirements: doc.additionalRequirements ?? '',
    status: doc.status,
    internalRemarks: doc.internalRemarks ?? '',
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

const mongooseShipmentInquiryRepository: ShipmentInquiryRepository = {
  async existsByReferenceCode(referenceCode) {
    const count = await ShipmentInquiry.countDocuments({ referenceCode }).exec();
    return count > 0;
  },

  async create(data) {
    const doc = await ShipmentInquiry.create({
      ...data,
      requiredServices: [...data.requiredServices],
    });
    return mapDoc(doc);
  },

  async list({ search, status, country, page, limit }) {
    const filter: Record<string, unknown> = {};
    if (status) {
      filter['status'] = status;
    }
    if (country) {
      filter['country'] = new RegExp(`^${escapeRegex(country)}$`, 'i');
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter['$or'] = [
        { referenceCode: regex },
        { contactName: regex },
        { companyName: regex },
        { email: regex },
        { productName: regex },
        { origin: regex },
        { destination: regex },
        { country: regex },
      ];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      ShipmentInquiry.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      ShipmentInquiry.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((doc) => mapDoc(doc)),
      total,
    };
  },

  async findById(id) {
    const doc = await ShipmentInquiry.findById(id).lean().exec();
    return doc ? mapDoc(doc) : null;
  },

  async updateById(id, patch) {
    const doc = await ShipmentInquiry.findByIdAndUpdate(
      id,
      { $set: patch },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();
    return doc ? mapDoc(doc) : null;
  },
};

export async function createShipmentInquiry(
  input: CreateShipmentInquiryInput,
  repo: ShipmentInquiryRepository = mongooseShipmentInquiryRepository,
): Promise<{ referenceCode: string; productName: string; createdAt: Date }> {
  let referenceCode = generateReferenceCode();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const exists = await repo.existsByReferenceCode(referenceCode);
    if (!exists) break;
    referenceCode = generateReferenceCode();
  }

  let expectedShipmentDate: Date | null = null;
  if (input.expectedShipmentDate?.trim()) {
    const parsed = new Date(input.expectedShipmentDate.trim());
    if (Number.isNaN(parsed.getTime())) {
      throw AppError.validation('Request validation failed', [
        { field: 'expectedShipmentDate', message: 'expectedShipmentDate must be a valid date' },
      ]);
    }
    expectedShipmentDate = parsed;
  }

  const requiredServices = Array.from(
    new Set((input.requiredServices ?? []).map((item) => item.trim()).filter(Boolean)),
  );

  const created = await repo.create({
    referenceCode,
    contactName: input.contactName.trim(),
    companyName: input.companyName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    country: input.country.trim(),
    productName: input.productName.trim(),
    quantity: input.quantity,
    unit: input.unit.trim(),
    origin: input.origin.trim(),
    destination: input.destination.trim(),
    expectedShipmentDate,
    requiredServices,
    additionalRequirements: input.additionalRequirements?.trim() ?? '',
    status: 'new',
    internalRemarks: '',
  });

  return {
    referenceCode: created.referenceCode,
    productName: created.productName,
    createdAt: created.createdAt,
  };
}

export async function listShipmentInquiries(
  query: ListShipmentInquiriesQuery,
  repo: ShipmentInquiryRepository = mongooseShipmentInquiryRepository,
): Promise<ListShipmentInquiriesResult> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const search = query.search?.trim() ?? '';
  const country = query.country?.trim() ?? '';
  const statusFilter: ShipmentInquiryStatusFilter = query.status ?? 'all';
  const status = statusFilter === 'all' ? undefined : statusFilter;

  const { items, total } = await repo.list({ search, status, country, page, limit });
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
      country,
      search,
    },
  };
}

export async function getShipmentInquiryById(
  id: string,
  repo: ShipmentInquiryRepository = mongooseShipmentInquiryRepository,
): Promise<ShipmentInquiryRecord> {
  const inquiry = await repo.findById(id);
  if (!inquiry) {
    throw AppError.notFound('Shipment inquiry not found');
  }
  return inquiry;
}

export async function updateShipmentInquiry(
  id: string,
  patch: { status?: ShipmentInquiryStatus; internalRemarks?: string },
  repo: ShipmentInquiryRepository = mongooseShipmentInquiryRepository,
): Promise<ShipmentInquiryRecord> {
  const updates: { status?: ShipmentInquiryStatus; internalRemarks?: string } = {};
  if (patch.status !== undefined) {
    updates.status = patch.status;
  }
  if (patch.internalRemarks !== undefined) {
    updates.internalRemarks = patch.internalRemarks.trim();
  }

  if (Object.keys(updates).length === 0) {
    throw AppError.badRequest('Provide status or internalRemarks to update');
  }

  const updated = await repo.updateById(id, updates);
  if (!updated) {
    throw AppError.notFound('Shipment inquiry not found');
  }
  return updated;
}

export async function setShipmentInquiryStatus(
  id: string,
  status: ShipmentInquiryStatus,
  repo: ShipmentInquiryRepository = mongooseShipmentInquiryRepository,
): Promise<ShipmentInquiryRecord> {
  return updateShipmentInquiry(id, { status }, repo);
}
