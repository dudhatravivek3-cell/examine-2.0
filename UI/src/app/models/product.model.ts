export type ProductStatus = 'draft' | 'published' | 'archived';

export type ProductStatusFilter = 'all' | ProductStatus;

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly status: ProductStatus;
  readonly updatedAt: string;
}

export interface ProductInput {
  readonly name: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly status: ProductStatus;
}
