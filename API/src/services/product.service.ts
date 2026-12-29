import { ProductCategory } from '../models/product-category.model.js';
import {
  DocumentVisibility,
  Product,
  ProductMediaAttributes,
  ProductSpecificationAttributes,
  ProductStatus,
} from '../models/product.model.js';
import { AppError } from '../utils/app-error.js';
import { slugifyCategoryName } from './product-category.service.js';

export type ProductStatusFilter = 'all' | ProductStatus;

export interface ProductSpecificationInput {
  readonly key?: string;
  readonly label: string;
  readonly fieldType: ProductSpecificationAttributes['fieldType'];
  readonly unit?: string;
  readonly required?: boolean;
  readonly displayOrder?: number;
  readonly options?: readonly string[];
  readonly value?: string | number | boolean | null;
}

export interface ProductMediaInput {
  readonly fileId: string;
  readonly category: 'images' | 'documents';
  readonly title?: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly storedAt: string;
  readonly displayOrder?: number;
  readonly visibility?: DocumentVisibility;
}

export interface ProductRecord {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly status: ProductStatus;
  readonly availableOnRequest: boolean;
  readonly specifications: readonly ProductSpecificationAttributes[];
  readonly images: readonly ProductMediaAttributes[];
  readonly documents: readonly ProductMediaAttributes[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ListProductsQuery {
  readonly search?: string;
  readonly categoryId?: string;
  readonly status?: ProductStatusFilter;
  readonly page?: number;
  readonly limit?: number;
}

export interface ListProductsResult {
  readonly items: readonly ProductRecord[];
  readonly meta: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNextPage: boolean;
    readonly hasPrevPage: boolean;
    readonly status: ProductStatusFilter;
    readonly categoryId: string;
    readonly search: string;
  };
}

export interface UpsertProductInput {
  readonly name: string;
  readonly slug?: string;
  readonly categoryId: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly status?: ProductStatus;
  readonly availableOnRequest?: boolean;
  readonly specifications?: readonly ProductSpecificationInput[];
  readonly images?: readonly ProductMediaInput[];
  readonly documents?: readonly ProductMediaInput[];
}

export interface CategorySummaryForProduct {
  readonly id: string;
  readonly name: string;
  readonly isActive: boolean;
}

export interface ProductRepository {
  findCategoryById(id: string): Promise<CategorySummaryForProduct | null>;
  list(params: {
    search: string;
    categoryId?: string;
    status?: ProductStatus;
    page: number;
    limit: number;
  }): Promise<{ items: ProductRecord[]; total: number }>;
  findById(id: string): Promise<ProductRecord | null>;
  findConflict(name: string, slug: string, excludeId?: string): Promise<ProductRecord | null>;
  create(data: {
    name: string;
    slug: string;
    categoryId: string;
    shortDescription: string;
    detailedDescription: string;
    status: ProductStatus;
    availableOnRequest: boolean;
    specifications: ProductSpecificationAttributes[];
    images: ProductMediaAttributes[];
    documents: ProductMediaAttributes[];
  }): Promise<ProductRecord>;
  updateById(
    id: string,
    data: {
      name: string;
      slug: string;
      categoryId: string;
      shortDescription: string;
      detailedDescription: string;
      status: ProductStatus;
      availableOnRequest: boolean;
      specifications: ProductSpecificationAttributes[];
      images: ProductMediaAttributes[];
      documents: ProductMediaAttributes[];
    },
  ): Promise<ProductRecord | null>;
  updateStatusById(id: string, status: ProductStatus): Promise<ProductRecord | null>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapCategoryRef(ref: unknown): { id: string; name: string } {
  if (ref && typeof ref === 'object' && '_id' in ref) {
    const populated = ref as { _id: unknown; name?: unknown };
    return {
      id: String(populated._id),
      name: typeof populated.name === 'string' ? populated.name : 'Uncategorized',
    };
  }
  return {
    id: String(ref ?? ''),
    name: 'Uncategorized',
  };
}

function mapProductDoc(doc: {
  _id: unknown;
  name: string;
  slug: string;
  categoryId: unknown;
  shortDescription: string;
  detailedDescription: string;
  status: ProductStatus;
  availableOnRequest?: boolean;
  specifications?: ProductSpecificationAttributes[];
  images?: ProductMediaAttributes[];
  documents?: ProductMediaAttributes[];
  createdAt?: Date;
  updatedAt?: Date;
}): ProductRecord {
  const category = mapCategoryRef(doc.categoryId);
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    categoryId: category.id,
    categoryName: category.name,
    shortDescription: doc.shortDescription,
    detailedDescription: doc.detailedDescription,
    status: doc.status,
    availableOnRequest: Boolean(doc.availableOnRequest),
    specifications: (doc.specifications ?? []).map((spec) => ({
      ...spec,
      options: [...(spec.options ?? [])],
    })),
    images: (doc.images ?? []).map((img) => ({ ...img })),
    documents: (doc.documents ?? []).map((file) => ({
      ...file,
      visibility: file.visibility === 'public' ? 'public' : 'private',
    })),
    createdAt: doc.createdAt ?? new Date(),
    updatedAt: doc.updatedAt ?? new Date(),
  };
}

const mongooseProductRepository: ProductRepository = {
  async findCategoryById(id) {
    const doc = await ProductCategory.findById(id).select('_id name isActive').lean().exec();
    if (!doc) {
      return null;
    }
    return {
      id: String(doc._id),
      name: doc.name,
      isActive: doc.isActive,
    };
  },

  async list({ search, categoryId, status, page, limit }) {
    const filter: Record<string, unknown> = {};
    if (categoryId) {
      filter['categoryId'] = categoryId;
    }
    if (status) {
      filter['status'] = status;
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter['$or'] = [{ name: regex }, { slug: regex }, { shortDescription: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      Product.find(filter)
        .populate('categoryId', 'name')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      Product.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((doc) => mapProductDoc(doc)),
      total,
    };
  },

  async findById(id) {
    const doc = await Product.findById(id).populate('categoryId', 'name').lean().exec();
    return doc ? mapProductDoc(doc) : null;
  },

  async findConflict(name, slug, excludeId) {
    const nameRegex = new RegExp(`^${escapeRegex(name)}$`, 'i');
    const filter: Record<string, unknown> = {
      $or: [{ name: nameRegex }, { slug }],
    };
    if (excludeId) {
      filter['_id'] = { $ne: excludeId };
    }

    const doc = await Product.findOne(filter).populate('categoryId', 'name').lean().exec();
    return doc ? mapProductDoc(doc) : null;
  },

  async create(data) {
    const created = await Product.create(data);
    const populated = await Product.findById(created._id)
      .populate('categoryId', 'name')
      .lean()
      .exec();
    return mapProductDoc(populated ?? created);
  },

  async updateById(id, data) {
    const doc = await Product.findByIdAndUpdate(
      id,
      { $set: data },
      { returnDocument: 'after', runValidators: true },
    )
      .populate('categoryId', 'name')
      .lean()
      .exec();

    return doc ? mapProductDoc(doc) : null;
  },

  async updateStatusById(id, status) {
    const doc = await Product.findByIdAndUpdate(
      id,
      { $set: { status } },
      { returnDocument: 'after', runValidators: true },
    )
      .populate('categoryId', 'name')
      .lean()
      .exec();

    return doc ? mapProductDoc(doc) : null;
  },
};

export function slugifyProductName(name: string): string {
  return slugifyCategoryName(name);
}

function toSpecificationKey(label: string, explicitKey?: string): string {
  const source = explicitKey?.trim() ? explicitKey.trim() : label.trim();
  const normalized = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);

  if (!normalized) {
    throw AppError.validation('Request validation failed', [
      {
        field: 'specifications',
        message: 'Specification label must contain alphanumeric characters',
      },
    ]);
  }

  return normalized;
}

function resolveSlug(name: string, explicitSlug?: string): string {
  const candidate = explicitSlug ? explicitSlug.trim().toLowerCase() : slugifyProductName(name);
  if (!candidate || candidate.length < 2) {
    throw AppError.validation('Request validation failed', [
      {
        field: explicitSlug ? 'slug' : 'name',
        message: 'Unable to derive a valid product slug (must contain alphanumeric characters)',
      },
    ]);
  }
  if (candidate.length > 140) {
    throw AppError.validation('Request validation failed', [
      { field: 'slug', message: 'slug must be at most 140 characters' },
    ]);
  }
  return candidate;
}

function normalizeSpecifications(
  specs: readonly ProductSpecificationInput[] = [],
): ProductSpecificationAttributes[] {
  const seenKeys = new Set<string>();

  const normalized = specs.map((spec, index) => {
    const label = spec.label.trim();
    const key = toSpecificationKey(label, spec.key);
    if (seenKeys.has(key)) {
      throw AppError.validation('Request validation failed', [
        {
          field: `specifications[${index}].key`,
          message: `Duplicate specification key "${key}"`,
        },
      ]);
    }
    seenKeys.add(key);

    const options =
      spec.fieldType === 'select'
        ? Array.from(new Set((spec.options ?? []).map((opt) => opt.trim()).filter(Boolean)))
        : [];

    if (spec.fieldType === 'select' && options.length === 0) {
      throw AppError.validation('Request validation failed', [
        {
          field: `specifications[${index}].options`,
          message: 'Select specifications require at least one option',
        },
      ]);
    }

    let value: string | number | boolean | null = null;
    if (spec.value !== undefined && spec.value !== null && spec.value !== '') {
      if (spec.fieldType === 'select' && typeof spec.value === 'string') {
        const trimmedVal = spec.value.trim();
        if (!options.includes(trimmedVal)) {
          throw AppError.validation('Request validation failed', [
            {
              field: `specifications[${index}].value`,
              message: `Value "${trimmedVal}" must be one of the configured options`,
            },
          ]);
        }
        value = trimmedVal;
      } else if (typeof spec.value === 'string') {
        value = spec.value.trim();
      } else {
        value = spec.value;
      }
    }

    return {
      key,
      label,
      fieldType: spec.fieldType,
      unit: spec.unit?.trim() ?? '',
      required: Boolean(spec.required),
      displayOrder: spec.displayOrder ?? index,
      options,
      value,
    };
  });

  return normalized.sort((a, b) => a.displayOrder - b.displayOrder);
}

function normalizeMediaList(
  items: readonly ProductMediaInput[] = [],
  expectedCategory: 'images' | 'documents',
): ProductMediaAttributes[] {
  const seenFileIds = new Set<string>();

  const normalized = items.map((item, index) => {
    const fileId = item.fileId.trim();
    if (seenFileIds.has(fileId)) {
      throw AppError.validation('Request validation failed', [
        {
          field: `${expectedCategory}[${index}].fileId`,
          message: `Duplicate file reference "${fileId}"`,
        },
      ]);
    }
    seenFileIds.add(fileId);

    return {
      fileId,
      category: expectedCategory,
      title: item.title?.trim() ?? '',
      mimeType: item.mimeType.trim(),
      sizeBytes: item.sizeBytes,
      storedAt: item.storedAt.trim(),
      displayOrder: item.displayOrder ?? index,
      ...(expectedCategory === 'documents'
        ? { visibility: (item.visibility === 'public' ? 'public' : 'private') as DocumentVisibility }
        : {}),
    };
  });

  return normalized.sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function listProducts(
  query: ListProductsQuery,
  repo: ProductRepository = mongooseProductRepository,
): Promise<ListProductsResult> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const search = query.search?.trim() ?? '';
  const statusFilter: ProductStatusFilter = query.status ?? 'all';
  const status = statusFilter === 'all' ? undefined : statusFilter;

  const { items, total } = await repo.list({
    search,
    categoryId: query.categoryId,
    status,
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
      categoryId: query.categoryId ?? '',
      search,
    },
  };
}

export async function getProductById(
  id: string,
  repo: ProductRepository = mongooseProductRepository,
): Promise<ProductRecord> {
  const product = await repo.findById(id);
  if (!product) {
    throw AppError.notFound('Product not found');
  }
  return product;
}

export async function createProduct(
  input: UpsertProductInput,
  repo: ProductRepository = mongooseProductRepository,
): Promise<ProductRecord> {
  const name = input.name.trim();
  const slug = resolveSlug(name, input.slug);
  const shortDescription = input.shortDescription.trim();
  const detailedDescription = input.detailedDescription.trim();
  const status: ProductStatus = input.status ?? 'draft';
  const availableOnRequest = Boolean(input.availableOnRequest);

  const category = await repo.findCategoryById(input.categoryId);
  if (!category) {
    throw AppError.validation('Request validation failed', [
      { field: 'categoryId', message: 'Selected category does not exist' },
    ]);
  }
  if (!category.isActive) {
    throw AppError.validation('Request validation failed', [
      { field: 'categoryId', message: 'New products must use an active category' },
    ]);
  }

  const conflict = await repo.findConflict(name, slug);
  if (conflict) {
    throw AppError.conflict('A product with this name or slug already exists');
  }

  const specifications = normalizeSpecifications(input.specifications);
  const images = normalizeMediaList(input.images, 'images');
  const documents = normalizeMediaList(input.documents, 'documents');

  return repo.create({
    name,
    slug,
    categoryId: category.id,
    shortDescription,
    detailedDescription,
    status,
    availableOnRequest,
    specifications,
    images,
    documents,
  });
}

export async function updateProduct(
  id: string,
  input: UpsertProductInput,
  repo: ProductRepository = mongooseProductRepository,
): Promise<ProductRecord> {
  const existing = await repo.findById(id);
  if (!existing) {
    throw AppError.notFound('Product not found');
  }

  const name = input.name.trim();
  const slug = resolveSlug(name, input.slug);
  const shortDescription = input.shortDescription.trim();
  const detailedDescription = input.detailedDescription.trim();
  const status: ProductStatus = input.status ?? existing.status;
  const availableOnRequest = input.availableOnRequest ?? existing.availableOnRequest;

  const category = await repo.findCategoryById(input.categoryId);
  if (!category) {
    throw AppError.validation('Request validation failed', [
      { field: 'categoryId', message: 'Selected category does not exist' },
    ]);
  }

  const isChangingCategory = existing.categoryId !== category.id;
  if (isChangingCategory && !category.isActive) {
    throw AppError.validation('Request validation failed', [
      { field: 'categoryId', message: 'Selected category must be active' },
    ]);
  }

  const conflict = await repo.findConflict(name, slug, id);
  if (conflict) {
    throw AppError.conflict('A product with this name or slug already exists');
  }

  const specifications = normalizeSpecifications(input.specifications);
  const images = normalizeMediaList(input.images, 'images');
  const documents = normalizeMediaList(input.documents, 'documents');

  const updated = await repo.updateById(id, {
    name,
    slug,
    categoryId: category.id,
    shortDescription,
    detailedDescription,
    status,
    availableOnRequest,
    specifications,
    images,
    documents,
  });

  if (!updated) {
    throw AppError.notFound('Product not found');
  }

  return updated;
}

export async function setProductStatus(
  id: string,
  status: ProductStatus,
  repo: ProductRepository = mongooseProductRepository,
): Promise<ProductRecord> {
  const updated = await repo.updateStatusById(id, status);
  if (!updated) {
    throw AppError.notFound('Product not found');
  }
  return updated;
}
