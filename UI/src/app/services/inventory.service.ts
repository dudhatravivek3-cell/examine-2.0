import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse, ApiSuccessResponse } from '../models/auth.model';
import {
  ApiInventoryBatchDto,
  InventoryBatch,
  InventoryBatchInput,
  InventoryPaginationMeta,
  ListBatchesParams,
  PaginatedBatchesResult,
  ProductInventorySummary,
} from '../models/inventory.model';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/inventory`;

  getBatches(params: ListBatchesParams = {}): Observable<PaginatedBatchesResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 10))
      .set('status', params.status ?? 'all');

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      httpParams = httpParams.set('search', trimmedSearch);
    }

    if (params.productId && params.productId !== 'all') {
      httpParams = httpParams.set('productId', params.productId);
    }

    return this.http
      .get<
        ApiSuccessResponse<{ batches: ApiInventoryBatchDto[] }, InventoryPaginationMeta>
      >(`${this.baseUrl}/batches`, { params: httpParams })
      .pipe(
        map((response) => {
          const batches = response.data.batches.map((dto) => this.mapDto(dto));
          const fallbackMeta: InventoryPaginationMeta = {
            page: params.page ?? 1,
            limit: params.limit ?? 10,
            total: batches.length,
            totalPages: batches.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPrevPage: false,
            status: params.status ?? 'all',
            productId: params.productId && params.productId !== 'all' ? params.productId : '',
            search: trimmedSearch ?? '',
          };
          return {
            batches,
            meta: response.meta ?? fallbackMeta,
          };
        }),
      );
  }

  getBatchById(id: string): Observable<InventoryBatch> {
    return this.http
      .get<ApiSuccessResponse<{ batch: ApiInventoryBatchDto }>>(`${this.baseUrl}/batches/${id}`)
      .pipe(map((response) => this.mapDto(response.data.batch)));
  }

  createBatch(input: InventoryBatchInput): Observable<InventoryBatch> {
    return this.http
      .post<ApiSuccessResponse<{ batch: ApiInventoryBatchDto }>>(
        `${this.baseUrl}/batches`,
        this.buildPayload(input),
      )
      .pipe(map((response) => this.mapDto(response.data.batch)));
  }

  updateBatch(id: string, input: InventoryBatchInput): Observable<InventoryBatch> {
    return this.http
      .put<ApiSuccessResponse<{ batch: ApiInventoryBatchDto }>>(
        `${this.baseUrl}/batches/${id}`,
        this.buildPayload(input),
      )
      .pipe(map((response) => this.mapDto(response.data.batch)));
  }

  setBatchStatus(id: string, isActive: boolean): Observable<InventoryBatch> {
    return this.http
      .patch<ApiSuccessResponse<{ batch: ApiInventoryBatchDto }>>(
        `${this.baseUrl}/batches/${id}/status`,
        { isActive },
      )
      .pipe(map((response) => this.mapDto(response.data.batch)));
  }

  getProductSummaries(): Observable<ProductInventorySummary[]> {
    return this.http
      .get<ApiSuccessResponse<{ summaries: ProductInventorySummary[] }>>(
        `${this.baseUrl}/products/summaries`,
      )
      .pipe(map((response) => response.data.summaries));
  }

  getProductBatches(
    productId: string,
    params: Omit<ListBatchesParams, 'productId'> = {},
  ): Observable<{ summary: ProductInventorySummary; batches: readonly InventoryBatch[]; meta: InventoryPaginationMeta }> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 10))
      .set('status', params.status ?? 'all');

    return this.http
      .get<
        ApiSuccessResponse<
          { summary: ProductInventorySummary; batches: ApiInventoryBatchDto[] },
          InventoryPaginationMeta
        >
      >(`${this.baseUrl}/products/${productId}/batches`, { params: httpParams })
      .pipe(
        map((response) => {
          const batches = response.data.batches.map((dto) => this.mapDto(dto));
          const fallbackMeta: InventoryPaginationMeta = {
            page: params.page ?? 1,
            limit: params.limit ?? 10,
            total: batches.length,
            totalPages: batches.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPrevPage: false,
            status: params.status ?? 'all',
            productId,
            search: '',
          };
          return {
            summary: response.data.summary,
            batches,
            meta: response.meta ?? fallbackMeta,
          };
        }),
      );
  }

  extractErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to reach the server. Please verify the API is running and try again.';
      }
      const apiBody = error.error as Partial<ApiErrorResponse> | null;
      const apiMsg = apiBody?.error?.message;
      const details = apiBody?.error?.details;

      if (error.status === 401) {
        return 'Your admin session has expired or is unauthorized. Please sign in again.';
      }
      if (error.status === 403) {
        return apiMsg || 'You do not have permission to perform this inventory action.';
      }
      if (error.status === 404) {
        return apiMsg || 'The requested inventory batch or product could not be found.';
      }
      if (error.status === 409) {
        return apiMsg || 'A batch with this reference number already exists.';
      }
      if (error.status === 400 && Array.isArray(details) && details.length > 0) {
        return details.map((d) => d.message).join(' ');
      }
      if (typeof apiMsg === 'string' && apiMsg.trim().length > 0) {
        return apiMsg;
      }
    }
    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }
    return 'Unable to complete inventory request. Please try again.';
  }

  private buildPayload(input: InventoryBatchInput): InventoryBatchInput {
    return {
      productId: input.productId.trim(),
      batchNumber: input.batchNumber.trim(),
      initialPcs: Number(input.initialPcs),
      initialCarats: Number(input.initialCarats),
      availablePcs: Number(input.availablePcs),
      availableCarats: Number(input.availableCarats),
      entryDate: input.entryDate,
      isActive: Boolean(input.isActive),
      remarks: input.remarks.trim(),
    };
  }

  private mapDto(dto: ApiInventoryBatchDto): InventoryBatch {
    return {
      id: dto.id,
      productId: dto.productId,
      productName: dto.productName,
      batchNumber: dto.batchNumber,
      initialPcs: dto.initialPcs,
      initialCarats: dto.initialCarats,
      availablePcs: dto.availablePcs,
      availableCarats: dto.availableCarats,
      entryDate: dto.entryDate ? dto.entryDate.slice(0, 10) : '',
      isActive: dto.isActive,
      status: dto.isActive ? 'active' : 'inactive',
      remarks: dto.remarks ?? '',
      createdAt: dto.createdAt ? dto.createdAt.slice(0, 10) : '',
      updatedAt: dto.updatedAt ? dto.updatedAt.slice(0, 10) : '',
    };
  }
}
