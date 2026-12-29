export type ProductStatus = 'draft' | 'published' | 'archived';

export type ProductStatusFilter = 'all' | ProductStatus;

export type SpecificationFieldType = 'text' | 'number' | 'boolean' | 'select';

export type DocumentVisibility = 'public' | 'private';

export interface ProductSpecification {
  readonly key?: string;
  readonly label: string;
  readonly fieldType: SpecificationFieldType;
  readonly unit: string;
  readonly required: boolean;
  readonly displayOrder: number;
  readonly options: readonly string[];
  readonly value?: string | number | boolean | null;
}

export interface ProductMediaItem {
  readonly fileId: string;
  readonly category: 'images' | 'documents';
  readonly title: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly storedAt: string;
  readonly displayOrder: number;
  readonly visibility?: DocumentVisibility;
}

export interface UploadedFileMetadata {
  readonly fileId: string;
  readonly category: 'images' | 'documents';
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly storedAt: string;
}

export interface ApiProductDto {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly status: ProductStatus;
  readonly availableOnRequest: boolean;
  readonly specifications: readonly ProductSpecification[];
  readonly images: readonly ProductMediaItem[];
  readonly documents: readonly ProductMediaItem[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly status: ProductStatus;
  readonly availableOnRequest: boolean;
  readonly specifications: readonly ProductSpecification[];
  readonly images: readonly ProductMediaItem[];
  readonly documents: readonly ProductMediaItem[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProductInput {
  readonly name: string;
  readonly categoryId: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly status: ProductStatus;
  readonly availableOnRequest: boolean;
  readonly specifications: readonly ProductSpecification[];
  readonly images: readonly ProductMediaItem[];
  readonly documents: readonly ProductMediaItem[];
}

export interface ProductPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
  readonly status: ProductStatusFilter;
  readonly categoryId: string;
  readonly search: string;
}

export interface ListProductsParams {
  readonly search?: string;
  readonly categoryId?: string;
  readonly status?: ProductStatusFilter;
  readonly page?: number;
  readonly limit?: number;
}

export interface PaginatedProductsResult {
  readonly products: readonly Product[];
  readonly meta: ProductPaginationMeta;
}
