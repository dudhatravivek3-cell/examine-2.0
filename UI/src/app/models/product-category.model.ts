export type CategoryStatus = 'active' | 'inactive';

export type CategoryStatusFilter = 'all' | CategoryStatus;

export interface ProductCategory {
  id: string;
  name: string;
  description: string;
  status: CategoryStatus;
  updatedAt: string;
}

export interface ProductCategoryInput {
  name: string;
  description: string;
  status: CategoryStatus;
}
