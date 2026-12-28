import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse, ApiSuccessResponse } from '../models/auth.model';
import {
  ApiProductCategoryDto,
  CategoryPaginationMeta,
  CategoryStatus,
  ListCategoriesParams,
  PaginatedCategoriesResult,
  ProductCategory,
  ProductCategoryInput,
} from '../models/product-category.model';

@Injectable({ providedIn: 'root' })
export class ProductCategoryService {
  private readonly http = inject(HttpClient);
  private readonly endpointUrl = `${environment.apiBaseUrl}/admin/categories`;

  getCategories(params: ListCategoriesParams = {}): Observable<PaginatedCategoriesResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 10))
      .set('status', params.status ?? 'all');

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      httpParams = httpParams.set('search', trimmedSearch);
    }

    return this.http
      .get<
        ApiSuccessResponse<{ categories: ApiProductCategoryDto[] }, CategoryPaginationMeta>
      >(this.endpointUrl, { params: httpParams })
      .pipe(
        map((response) => {
          const categories = response.data.categories.map((dto) => this.mapDtoToCategory(dto));
          const fallbackMeta: CategoryPaginationMeta = {
            page: params.page ?? 1,
            limit: params.limit ?? 10,
            total: categories.length,
            totalPages: categories.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPrevPage: false,
            status: params.status ?? 'all',
            search: trimmedSearch ?? '',
          };
          return {
            categories,
            meta: response.meta ?? fallbackMeta,
          };
        }),
      );
  }

  getCategoryById(id: string): Observable<ProductCategory> {
    return this.http
      .get<ApiSuccessResponse<{ category: ApiProductCategoryDto }>>(`${this.endpointUrl}/${id}`)
      .pipe(map((response) => this.mapDtoToCategory(response.data.category)));
  }

  createCategory(input: ProductCategoryInput): Observable<ProductCategory> {
    const body = this.buildWritePayload(input);
    return this.http
      .post<ApiSuccessResponse<{ category: ApiProductCategoryDto }>>(this.endpointUrl, body)
      .pipe(map((response) => this.mapDtoToCategory(response.data.category)));
  }

  updateCategory(id: string, input: ProductCategoryInput): Observable<ProductCategory> {
    const body = this.buildWritePayload(input);
    return this.http
      .put<ApiSuccessResponse<{ category: ApiProductCategoryDto }>>(
        `${this.endpointUrl}/${id}`,
        body,
      )
      .pipe(map((response) => this.mapDtoToCategory(response.data.category)));
  }

  setCategoryStatus(id: string, status: CategoryStatus): Observable<ProductCategory> {
    return this.http
      .patch<ApiSuccessResponse<{ category: ApiProductCategoryDto }>>(
        `${this.endpointUrl}/${id}/status`,
        { isActive: status === 'active' },
      )
      .pipe(map((response) => this.mapDtoToCategory(response.data.category)));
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
        return apiMsg || 'You do not have permission to perform this category action.';
      }
      if (error.status === 404) {
        return apiMsg || 'The selected product category could not be found.';
      }
      if (error.status === 409) {
        return apiMsg || 'A product category with this name or slug already exists.';
      }
      if (error.status === 400 && Array.isArray(details) && details.length > 0) {
        return details.map((detail) => detail.message).join(' ');
      }
      if (typeof apiMsg === 'string' && apiMsg.trim().length > 0) {
        return apiMsg;
      }
    }

    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }

    return 'Unable to complete category request. Please try again.';
  }

  private buildWritePayload(input: ProductCategoryInput): {
    name: string;
    description: string;
    isActive: boolean;
    slug?: string;
  } {
    const payload: {
      name: string;
      description: string;
      isActive: boolean;
      slug?: string;
    } = {
      name: input.name.trim(),
      description: input.description.trim(),
      isActive: input.status === 'active',
    };

    const trimmedSlug = input.slug?.trim();
    if (trimmedSlug) {
      payload.slug = trimmedSlug.toLowerCase();
    }

    return payload;
  }

  private mapDtoToCategory(dto: ApiProductCategoryDto): ProductCategory {
    return {
      id: dto.id,
      name: dto.name,
      slug: dto.slug,
      description: dto.description,
      status: dto.isActive ? 'active' : 'inactive',
      isActive: dto.isActive,
      createdAt: dto.createdAt ? dto.createdAt.slice(0, 10) : '',
      updatedAt: dto.updatedAt ? dto.updatedAt.slice(0, 10) : '',
    };
  }
}
