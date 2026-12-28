export type CategoryStatus = 'active' | 'inactive';

export type CategoryStatusFilter = 'all' | CategoryStatus;

export interface ApiProductCategoryDto {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProductCategory {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  readonly status: CategoryStatus;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProductCategoryInput {
  readonly name: string;
  readonly description: string;
  readonly status: CategoryStatus;
  readonly slug?: string;
}

export interface CategoryPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
  readonly status: CategoryStatusFilter;
  readonly search: string;
}

export interface ListCategoriesParams {
  readonly search?: string;
  readonly status?: CategoryStatusFilter;
  readonly page?: number;
  readonly limit?: number;
}

export interface PaginatedCategoriesResult {
  readonly categories: readonly ProductCategory[];
  readonly meta: CategoryPaginationMeta;
}
