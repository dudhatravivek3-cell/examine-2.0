import { Types } from 'mongoose';
import { InventoryBatch } from '../models/inventory-batch.model.js';
import { Product } from '../models/product.model.js';
import { AppError } from '../utils/app-error.js';

export type BatchStatusFilter = 'all' | 'active' | 'inactive';

export interface InventoryBatchRecord {
  readonly id: string;
  readonly productId: string;
  readonly productName: string;
  readonly batchNumber: string;
  readonly initialPcs: number;
  readonly initialCarats: number;
  readonly availablePcs: number;
  readonly availableCarats: number;
  readonly entryDate: Date;
  readonly isActive: boolean;
  readonly remarks: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ProductInventorySummary {
  readonly productId: string;
  readonly productName: string;
  readonly totalInitialPcs: number;
  readonly totalInitialCarats: number;
  readonly totalAvailablePcs: number;
  readonly totalAvailableCarats: number;
  readonly activeBatchCount: number;
  readonly inactiveBatchCount: number;
}

export interface ListBatchesQuery {
  readonly search?: string;
  readonly productId?: string;
  readonly status?: BatchStatusFilter;
  readonly page?: number;
  readonly limit?: number;
}

export interface ListBatchesResult {
  readonly items: readonly InventoryBatchRecord[];
  readonly meta: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNextPage: boolean;
    readonly hasPrevPage: boolean;
    readonly status: BatchStatusFilter;
    readonly productId: string;
    readonly search: string;
  };
}

export interface UpsertBatchInput {
  readonly productId: string;
  readonly batchNumber: string;
  readonly initialPcs: number;
  readonly initialCarats: number;
  readonly availablePcs: number;
  readonly availableCarats: number;
  readonly entryDate: string;
  readonly isActive?: boolean;
  readonly remarks?: string;
}

export interface ProductSummaryRef {
  readonly id: string;
  readonly name: string;
}

export interface InventoryBatchRepository {
  findProductById(id: string): Promise<ProductSummaryRef | null>;
  listAllProducts(): Promise<ProductSummaryRef[]>;
  list(params: {
    search: string;
    productId?: string;
    isActive?: boolean;
    page: number;
    limit: number;
  }): Promise<{ items: InventoryBatchRecord[]; total: number }>;
  findById(id: string): Promise<InventoryBatchRecord | null>;
  findConflict(batchNumber: string, excludeId?: string): Promise<InventoryBatchRecord | null>;
  create(data: {
    productId: string;
    batchNumber: string;
    initialPcs: number;
    initialCarats: number;
    availablePcs: number;
    availableCarats: number;
    entryDate: Date;
    isActive: boolean;
    remarks: string;
  }): Promise<InventoryBatchRecord>;
  updateById(
    id: string,
    data: {
      productId: string;
      batchNumber: string;
      initialPcs: number;
      initialCarats: number;
      availablePcs: number;
      availableCarats: number;
      entryDate: Date;
      isActive: boolean;
      remarks: string;
    },
  ): Promise<InventoryBatchRecord | null>;
  updateStatusById(id: string, isActive: boolean): Promise<InventoryBatchRecord | null>;
  getSummariesByProductIds(productIds?: readonly string[]): Promise<ProductInventorySummary[]>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function roundCarats(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function mapProductRef(ref: unknown): { id: string; name: string } {
  if (ref && typeof ref === 'object' && '_id' in ref) {
    const populated = ref as { _id: unknown; name?: unknown };
    return {
      id: String(populated._id),
      name: typeof populated.name === 'string' ? populated.name : 'Unknown Product',
    };
  }
  return {
    id: String(ref ?? ''),
    name: 'Unknown Product',
  };
}

function mapBatchDoc(doc: {
  _id: unknown;
  productId: unknown;
  batchNumber: string;
  initialPcs: number;
  initialCarats: number;
  availablePcs: number;
  availableCarats: number;
  entryDate: Date;
  isActive: boolean;
  remarks?: string;
  createdAt?: Date;
  updatedAt?: Date;
}): InventoryBatchRecord {
  const product = mapProductRef(doc.productId);
  return {
    id: String(doc._id),
    productId: product.id,
    productName: product.name,
    batchNumber: doc.batchNumber,
    initialPcs: doc.initialPcs,
    initialCarats: roundCarats(doc.initialCarats),
    availablePcs: doc.availablePcs,
    availableCarats: roundCarats(doc.availableCarats),
    entryDate: doc.entryDate,
    isActive: doc.isActive,
    remarks: doc.remarks ?? '',
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

const mongooseInventoryRepository: InventoryBatchRepository = {
  async findProductById(id) {
    const doc = await Product.findById(id).select('_id name').lean().exec();
    return doc ? { id: String(doc._id), name: doc.name } : null;
  },

  async listAllProducts() {
    const docs = await Product.find({}).select('_id name').sort({ name: 1 }).lean().exec();
    return docs.map((doc) => ({ id: String(doc._id), name: doc.name }));
  },

  async list({ search, productId, isActive, page, limit }) {
    const filter: Record<string, unknown> = {};
    if (productId) {
      filter['productId'] = productId;
    }
    if (isActive !== undefined) {
      filter['isActive'] = isActive;
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter['$or'] = [{ batchNumber: regex }, { remarks: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      InventoryBatch.find(filter)
        .populate('productId', 'name')
        .sort({ entryDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      InventoryBatch.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((doc) => mapBatchDoc(doc)),
      total,
    };
  },

  async findById(id) {
    const doc = await InventoryBatch.findById(id).populate('productId', 'name').lean().exec();
    return doc ? mapBatchDoc(doc) : null;
  },

  async findConflict(batchNumber, excludeId) {
    const regex = new RegExp(`^${escapeRegex(batchNumber)}$`, 'i');
    const filter: Record<string, unknown> = { batchNumber: regex };
    if (excludeId) {
      filter['_id'] = { $ne: excludeId };
    }
    const doc = await InventoryBatch.findOne(filter).populate('productId', 'name').lean().exec();
    return doc ? mapBatchDoc(doc) : null;
  },

  async create(data) {
    const created = await InventoryBatch.create(data);
    const populated = await InventoryBatch.findById(created._id)
      .populate('productId', 'name')
      .lean()
      .exec();
    return mapBatchDoc(populated ?? created);
  },

  async updateById(id, data) {
    const doc = await InventoryBatch.findByIdAndUpdate(
      id,
      { $set: data },
      { returnDocument: 'after', runValidators: true },
    )
      .populate('productId', 'name')
      .lean()
      .exec();
    return doc ? mapBatchDoc(doc) : null;
  },

  async updateStatusById(id, isActive) {
    const doc = await InventoryBatch.findByIdAndUpdate(
      id,
      { $set: { isActive } },
      { returnDocument: 'after', runValidators: true },
    )
      .populate('productId', 'name')
      .lean()
      .exec();
    return doc ? mapBatchDoc(doc) : null;
  },

  async getSummariesByProductIds(productIds) {
    const products =
      productIds && productIds.length > 0
        ? await Product.find({
            _id: { $in: productIds.map((id) => new Types.ObjectId(id)) },
          })
            .select('_id name')
            .sort({ name: 1 })
            .lean()
            .exec()
        : await Product.find({}).select('_id name').sort({ name: 1 }).lean().exec();

    const targetIds = products.map((p) => p._id);
    const aggRows =
      targetIds.length === 0
        ? []
        : await InventoryBatch.aggregate<{
            _id: Types.ObjectId;
            totalInitialPcs: number;
            totalInitialCarats: number;
            totalAvailablePcs: number;
            totalAvailableCarats: number;
            activeBatchCount: number;
            inactiveBatchCount: number;
          }>([
            { $match: { productId: { $in: targetIds } } },
            {
              $group: {
                _id: '$productId',
                totalInitialPcs: { $sum: '$initialPcs' },
                totalInitialCarats: { $sum: '$initialCarats' },
                totalAvailablePcs: { $sum: '$availablePcs' },
                totalAvailableCarats: { $sum: '$availableCarats' },
                activeBatchCount: {
                  $sum: { $cond: ['$isActive', 1, 0] },
                },
                inactiveBatchCount: {
                  $sum: { $cond: ['$isActive', 0, 1] },
                },
              },
            },
          ]).exec();

    const statsById = new Map(aggRows.map((row) => [String(row._id), row]));

    return products.map((product) => {
      const id = String(product._id);
      const stats = statsById.get(id);
      return {
        productId: id,
        productName: product.name,
        totalInitialPcs: stats?.totalInitialPcs ?? 0,
        totalInitialCarats: roundCarats(stats?.totalInitialCarats ?? 0),
        totalAvailablePcs: stats?.totalAvailablePcs ?? 0,
        totalAvailableCarats: roundCarats(stats?.totalAvailableCarats ?? 0),
        activeBatchCount: stats?.activeBatchCount ?? 0,
        inactiveBatchCount: stats?.inactiveBatchCount ?? 0,
      };
    });
  },
};

function validateQuantities(input: {
  initialPcs: number;
  initialCarats: number;
  availablePcs: number;
  availableCarats: number;
}): void {
  const errors: Array<{ field: string; message: string }> = [];

  if (input.initialPcs < 0 || !Number.isInteger(input.initialPcs)) {
    errors.push({ field: 'initialPcs', message: 'initialPcs must be a non-negative integer' });
  }
  if (input.availablePcs < 0 || !Number.isInteger(input.availablePcs)) {
    errors.push({ field: 'availablePcs', message: 'availablePcs must be a non-negative integer' });
  }
  if (input.initialCarats < 0 || !Number.isFinite(input.initialCarats)) {
    errors.push({ field: 'initialCarats', message: 'initialCarats must be a non-negative number' });
  }
  if (input.availableCarats < 0 || !Number.isFinite(input.availableCarats)) {
    errors.push({
      field: 'availableCarats',
      message: 'availableCarats must be a non-negative number',
    });
  }
  if (input.availablePcs > input.initialPcs) {
    errors.push({
      field: 'availablePcs',
      message: 'Available PCS cannot exceed initial PCS',
    });
  }
  if (input.availableCarats > input.initialCarats) {
    errors.push({
      field: 'availableCarats',
      message: 'Available carats cannot exceed initial carats',
    });
  }

  if (errors.length > 0) {
    throw AppError.validation('Request validation failed', errors);
  }
}

export async function listInventoryBatches(
  query: ListBatchesQuery,
  repo: InventoryBatchRepository = mongooseInventoryRepository,
): Promise<ListBatchesResult> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const search = query.search?.trim() ?? '';
  const status: BatchStatusFilter = query.status ?? 'all';
  const isActive = status === 'all' ? undefined : status === 'active';

  const { items, total } = await repo.list({
    search,
    productId: query.productId,
    isActive,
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
      status,
      productId: query.productId ?? '',
      search,
    },
  };
}

export async function getInventoryBatchById(
  id: string,
  repo: InventoryBatchRepository = mongooseInventoryRepository,
): Promise<InventoryBatchRecord> {
  const batch = await repo.findById(id);
  if (!batch) {
    throw AppError.notFound('Inventory batch not found');
  }
  return batch;
}

export async function createInventoryBatch(
  input: UpsertBatchInput,
  repo: InventoryBatchRepository = mongooseInventoryRepository,
): Promise<InventoryBatchRecord> {
  const batchNumber = input.batchNumber.trim();
  const remarks = input.remarks?.trim() ?? '';
  const entryDate = new Date(input.entryDate);
  if (Number.isNaN(entryDate.getTime())) {
    throw AppError.validation('Request validation failed', [
      { field: 'entryDate', message: 'entryDate must be a valid date' },
    ]);
  }

  validateQuantities(input);

  const product = await repo.findProductById(input.productId);
  if (!product) {
    throw AppError.validation('Request validation failed', [
      { field: 'productId', message: 'Selected product does not exist' },
    ]);
  }

  const conflict = await repo.findConflict(batchNumber);
  if (conflict) {
    throw AppError.conflict(`Batch reference "${batchNumber}" already exists`);
  }

  return repo.create({
    productId: product.id,
    batchNumber,
    initialPcs: input.initialPcs,
    initialCarats: roundCarats(input.initialCarats),
    availablePcs: input.availablePcs,
    availableCarats: roundCarats(input.availableCarats),
    entryDate,
    isActive: input.isActive ?? true,
    remarks,
  });
}

export async function updateInventoryBatch(
  id: string,
  input: UpsertBatchInput,
  repo: InventoryBatchRepository = mongooseInventoryRepository,
): Promise<InventoryBatchRecord> {
  const existing = await repo.findById(id);
  if (!existing) {
    throw AppError.notFound('Inventory batch not found');
  }

  const batchNumber = input.batchNumber.trim();
  const remarks = input.remarks?.trim() ?? '';
  const entryDate = new Date(input.entryDate);
  if (Number.isNaN(entryDate.getTime())) {
    throw AppError.validation('Request validation failed', [
      { field: 'entryDate', message: 'entryDate must be a valid date' },
    ]);
  }

  validateQuantities(input);

  const product = await repo.findProductById(input.productId);
  if (!product) {
    throw AppError.validation('Request validation failed', [
      { field: 'productId', message: 'Selected product does not exist' },
    ]);
  }

  const conflict = await repo.findConflict(batchNumber, id);
  if (conflict) {
    throw AppError.conflict(`Batch reference "${batchNumber}" already exists`);
  }

  const updated = await repo.updateById(id, {
    productId: product.id,
    batchNumber,
    initialPcs: input.initialPcs,
    initialCarats: roundCarats(input.initialCarats),
    availablePcs: input.availablePcs,
    availableCarats: roundCarats(input.availableCarats),
    entryDate,
    isActive: input.isActive ?? existing.isActive,
    remarks,
  });

  if (!updated) {
    throw AppError.notFound('Inventory batch not found');
  }

  return updated;
}

export async function setInventoryBatchStatus(
  id: string,
  isActive: boolean,
  repo: InventoryBatchRepository = mongooseInventoryRepository,
): Promise<InventoryBatchRecord> {
  const updated = await repo.updateStatusById(id, isActive);
  if (!updated) {
    throw AppError.notFound('Inventory batch not found');
  }
  return updated;
}

export async function getAllProductInventorySummaries(
  repo: InventoryBatchRepository = mongooseInventoryRepository,
): Promise<ProductInventorySummary[]> {
  return repo.getSummariesByProductIds();
}

export async function getProductBatchesWithSummary(
  productId: string,
  query: Omit<ListBatchesQuery, 'productId'>,
  repo: InventoryBatchRepository = mongooseInventoryRepository,
): Promise<{
  readonly summary: ProductInventorySummary;
  readonly items: readonly InventoryBatchRecord[];
  readonly meta: ListBatchesResult['meta'];
}> {
  const product = await repo.findProductById(productId);
  if (!product) {
    throw AppError.notFound('Product not found');
  }

  const [listResult, summaries] = await Promise.all([
    listInventoryBatches({ ...query, productId }, repo),
    repo.getSummariesByProductIds([productId]),
  ]);

  return {
    summary: summaries[0] ?? {
      productId: product.id,
      productName: product.name,
      totalInitialPcs: 0,
      totalInitialCarats: 0,
      totalAvailablePcs: 0,
      totalAvailableCarats: 0,
      activeBatchCount: 0,
      inactiveBatchCount: 0,
    },
    items: listResult.items,
    meta: listResult.meta,
  };
}
