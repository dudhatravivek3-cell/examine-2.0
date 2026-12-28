export type BatchStatus = 'active' | 'inactive';

export type BatchStatusFilter = 'all' | BatchStatus;

export interface ApiInventoryBatchDto {
  readonly id: string;
  readonly productId: string;
  readonly productName: string;
  readonly batchNumber: string;
  readonly initialPcs: number;
  readonly initialCarats: number;
  readonly availablePcs: number;
  readonly availableCarats: number;
  readonly entryDate: string;
  readonly isActive: boolean;
  readonly remarks: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InventoryBatch {
  readonly id: string;
  readonly productId: string;
  readonly productName: string;
  readonly batchNumber: string;
  readonly initialPcs: number;
  readonly initialCarats: number;
  readonly availablePcs: number;
  readonly availableCarats: number;
  readonly entryDate: string;
  readonly isActive: boolean;
  readonly status: BatchStatus;
  readonly remarks: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InventoryBatchInput {
  readonly productId: string;
  readonly batchNumber: string;
  readonly initialPcs: number;
  readonly initialCarats: number;
  readonly availablePcs: number;
  readonly availableCarats: number;
  readonly entryDate: string;
  readonly isActive: boolean;
  readonly remarks: string;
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

export interface InventoryPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
  readonly status: BatchStatusFilter;
  readonly productId: string;
  readonly search: string;
}

export interface ListBatchesParams {
  readonly search?: string;
  readonly productId?: string;
  readonly status?: BatchStatusFilter;
  readonly page?: number;
  readonly limit?: number;
}

export interface PaginatedBatchesResult {
  readonly batches: readonly InventoryBatch[];
  readonly meta: InventoryPaginationMeta;
}
