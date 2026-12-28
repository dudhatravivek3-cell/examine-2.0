import { ProductCategory, ProductCategoryAttributes } from '../models/product-category.model.js';
import { AppError } from '../utils/app-error.js';

export type CategoryStatusFilter = 'all' | 'active' | 'inactive';

export interface ProductCategoryRecord {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ListCategoriesQuery {
  readonly search?: string;
  readonly status?: CategoryStatusFilter;
  readonly isActive?: boolean;
  readonly page?: number;
  readonly limit?: number;
}

export interface ListCategoriesResult {
  readonly items: readonly ProductCategoryRecord[];
  readonly meta: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNextPage: boolean;
    readonly hasPrevPage: boolean;
    readonly status: CategoryStatusFilter;
    readonly search: string;
  };
}

export interface UpsertCategoryInput {
  readonly name: string;
  readonly slug?: string;
  readonly description: string;
  readonly isActive?: boolean;
}

export interface ProductCategoryRepository {
  list(params: {
    search: string;
    isActive?: boolean;
    page: number;
    limit: number;
  }): Promise<{ items: ProductCategoryRecord[]; total: number }>;
  findById(id: string): Promise<ProductCategoryRecord | null>;
  findConflict(name: string, slug: string, excludeId?: string): Promise<ProductCategoryRecord | null>;
  create(data: {
    name: string;
    slug: string;
    description: string;
    isActive: boolean;
  }): Promise<ProductCategoryRecord>;
  updateById(
    id: string,
    data: {
      name: string;
      slug: string;
      description: string;
      isActive?: boolean;
    },
  ): Promise<ProductCategoryRecord | null>;
  updateStatusById(id: string, isActive: boolean): Promise<ProductCategoryRecord | null>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapDocToRecord(doc: {
  _id: unknown;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}): ProductCategoryRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    isActive: doc.isActive,
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

const mongooseCategoryRepository: ProductCategoryRepository = {
  async list({ search, isActive, page, limit }) {
    const filter: Record<string, unknown> = {};
    if (isActive !== undefined) {
      filter['isActive'] = isActive;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter['$or'] = [{ name: regex }, { slug: regex }, { description: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      ProductCategory.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      ProductCategory.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((doc) => mapDocToRecord(doc)),
      total,
    };
  },

  async findById(id) {
    const doc = await ProductCategory.findById(id).lean().exec();
    return doc ? mapDocToRecord(doc) : null;
  },

  async findConflict(name, slug, excludeId) {
    const nameRegex = new RegExp(`^${escapeRegex(name)}$`, 'i');
    const filter: Record<string, unknown> = {
      $or: [{ name: nameRegex }, { slug }],
    };
    if (excludeId) {
      filter['_id'] = { $ne: excludeId };
    }

    const doc = await ProductCategory.findOne(filter).lean().exec();
    return doc ? mapDocToRecord(doc) : null;
  },

  async create(data) {
    const doc = await ProductCategory.create(data);
    return mapDocToRecord(doc);
  },

  async updateById(id, data) {
    const updatePayload: Partial<ProductCategoryAttributes> = {
      name: data.name,
      slug: data.slug,
      description: data.description,
    };
    if (data.isActive !== undefined) {
      updatePayload.isActive = data.isActive;
    }

    const doc = await ProductCategory.findByIdAndUpdate(
      id,
      { $set: updatePayload },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();

    return doc ? mapDocToRecord(doc) : null;
  },

  async updateStatusById(id, isActive) {
    const doc = await ProductCategory.findByIdAndUpdate(
      id,
      { $set: { isActive } },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();

    return doc ? mapDocToRecord(doc) : null;
  },
};

export function slugifyCategoryName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function resolveSlug(name: string, explicitSlug?: string): string {
  const candidate = explicitSlug ? explicitSlug.trim().toLowerCase() : slugifyCategoryName(name);
  if (!candidate || candidate.length < 2) {
    throw AppError.validation('Request validation failed', [
      {
        field: explicitSlug ? 'slug' : 'name',
        message: 'Unable to derive a valid category slug (must contain alphanumeric characters)',
      },
    ]);
  }
  if (candidate.length > 120) {
    throw AppError.validation('Request validation failed', [
      { field: 'slug', message: 'slug must be at most 120 characters' },
    ]);
  }
  return candidate;
}

function resolveStatusFilter(
  status?: CategoryStatusFilter,
  isActive?: boolean,
): { statusLabel: CategoryStatusFilter; isActiveFilter?: boolean } {
  if (status === 'active') {
    return { statusLabel: 'active', isActiveFilter: true };
  }
  if (status === 'inactive') {
    return { statusLabel: 'inactive', isActiveFilter: false };
  }
  if (status === 'all') {
    return { statusLabel: 'all', isActiveFilter: undefined };
  }
  if (isActive !== undefined) {
    return {
      statusLabel: isActive ? 'active' : 'inactive',
      isActiveFilter: isActive,
    };
  }
  return { statusLabel: 'all', isActiveFilter: undefined };
}

export async function listProductCategories(
  query: ListCategoriesQuery,
  repo: ProductCategoryRepository = mongooseCategoryRepository,
): Promise<ListCategoriesResult> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const search = query.search?.trim() ?? '';
  const { statusLabel, isActiveFilter } = resolveStatusFilter(query.status, query.isActive);

  const { items, total } = await repo.list({
    search,
    isActive: isActiveFilter,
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
      status: statusLabel,
      search,
    },
  };
}

export async function getProductCategoryById(
  id: string,
  repo: ProductCategoryRepository = mongooseCategoryRepository,
): Promise<ProductCategoryRecord> {
  const category = await repo.findById(id);
  if (!category) {
    throw AppError.notFound('Product category not found');
  }
  return category;
}

export async function createProductCategory(
  input: UpsertCategoryInput,
  repo: ProductCategoryRepository = mongooseCategoryRepository,
): Promise<ProductCategoryRecord> {
  const name = input.name.trim();
  const description = input.description.trim();
  const slug = resolveSlug(name, input.slug);
  const isActive = input.isActive ?? true;

  const conflict = await repo.findConflict(name, slug);
  if (conflict) {
    throw AppError.conflict('A product category with this name or slug already exists');
  }

  return repo.create({ name, slug, description, isActive });
}

export async function updateProductCategory(
  id: string,
  input: UpsertCategoryInput,
  repo: ProductCategoryRepository = mongooseCategoryRepository,
): Promise<ProductCategoryRecord> {
  const existing = await repo.findById(id);
  if (!existing) {
    throw AppError.notFound('Product category not found');
  }

  const name = input.name.trim();
  const description = input.description.trim();
  const slug = resolveSlug(name, input.slug);

  const conflict = await repo.findConflict(name, slug, id);
  if (conflict) {
    throw AppError.conflict('A product category with this name or slug already exists');
  }

  const updated = await repo.updateById(id, {
    name,
    slug,
    description,
    isActive: input.isActive,
  });

  if (!updated) {
    throw AppError.notFound('Product category not found');
  }

  return updated;
}

export async function setProductCategoryStatus(
  id: string,
  isActive: boolean,
  repo: ProductCategoryRepository = mongooseCategoryRepository,
): Promise<ProductCategoryRecord> {
  const updated = await repo.updateStatusById(id, isActive);
  if (!updated) {
    throw AppError.notFound('Product category not found');
  }
  return updated;
}
