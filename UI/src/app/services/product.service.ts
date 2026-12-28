import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse, ApiSuccessResponse } from '../models/auth.model';
import {
  ApiProductDto,
  ListProductsParams,
  PaginatedProductsResult,
  Product,
  ProductInput,
  ProductPaginationMeta,
  ProductStatus,
  UploadedFileMetadata,
} from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly productsUrl = `${environment.apiBaseUrl}/admin/products`;
  private readonly uploadsUrl = `${environment.apiBaseUrl}/uploads`;

  getProducts(params: ListProductsParams = {}): Observable<PaginatedProductsResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 10))
      .set('status', params.status ?? 'all');

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      httpParams = httpParams.set('search', trimmedSearch);
    }

    if (params.categoryId && params.categoryId !== 'all') {
      httpParams = httpParams.set('categoryId', params.categoryId);
    }

    return this.http
      .get<
        ApiSuccessResponse<{ products: ApiProductDto[] }, ProductPaginationMeta>
      >(this.productsUrl, { params: httpParams })
      .pipe(
        map((response) => {
          const products = response.data.products.map((dto) => this.mapDtoToProduct(dto));
          const fallbackMeta: ProductPaginationMeta = {
            page: params.page ?? 1,
            limit: params.limit ?? 10,
            total: products.length,
            totalPages: products.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPrevPage: false,
            status: params.status ?? 'all',
            categoryId: params.categoryId && params.categoryId !== 'all' ? params.categoryId : '',
            search: trimmedSearch ?? '',
          };

          return {
            products,
            meta: response.meta ?? fallbackMeta,
          };
        }),
      );
  }

  getProductById(id: string): Observable<Product> {
    return this.http
      .get<ApiSuccessResponse<{ product: ApiProductDto }>>(`${this.productsUrl}/${id}`)
      .pipe(map((response) => this.mapDtoToProduct(response.data.product)));
  }

  createProduct(input: ProductInput): Observable<Product> {
    return this.http
      .post<ApiSuccessResponse<{ product: ApiProductDto }>>(
        this.productsUrl,
        this.buildWritePayload(input),
      )
      .pipe(map((response) => this.mapDtoToProduct(response.data.product)));
  }

  updateProduct(id: string, input: ProductInput): Observable<Product> {
    return this.http
      .put<ApiSuccessResponse<{ product: ApiProductDto }>>(
        `${this.productsUrl}/${id}`,
        this.buildWritePayload(input),
      )
      .pipe(map((response) => this.mapDtoToProduct(response.data.product)));
  }

  setProductStatus(id: string, status: ProductStatus): Observable<Product> {
    return this.http
      .patch<ApiSuccessResponse<{ product: ApiProductDto }>>(
        `${this.productsUrl}/${id}/status`,
        { status },
      )
      .pipe(map((response) => this.mapDtoToProduct(response.data.product)));
  }

  uploadImage(file: File): Observable<UploadedFileMetadata> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http
      .post<ApiSuccessResponse<UploadedFileMetadata>>(`${this.uploadsUrl}/image`, formData)
      .pipe(map((response) => response.data));
  }

  uploadDocument(file: File): Observable<UploadedFileMetadata> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http
      .post<ApiSuccessResponse<UploadedFileMetadata>>(`${this.uploadsUrl}/document`, formData)
      .pipe(map((response) => response.data));
  }

  fetchPrivateFile(category: 'images' | 'documents', fileId: string): Observable<Blob> {
    return this.http.get(`${this.uploadsUrl}/${category}/${fileId}`, {
      responseType: 'blob',
    });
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
        return apiMsg || 'You do not have permission to perform this product action.';
      }
      if (error.status === 404) {
        return apiMsg || 'The requested product could not be found.';
      }
      if (error.status === 409) {
        return apiMsg || 'A product with this name or slug already exists.';
      }
      if (error.status === 413) {
        return apiMsg || 'The uploaded file or request exceeds the allowed size limit.';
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

    return 'Unable to complete product request. Please try again.';
  }

  private buildWritePayload(input: ProductInput): ProductInput {
    return {
      name: input.name.trim(),
      categoryId: input.categoryId.trim(),
      shortDescription: input.shortDescription.trim(),
      detailedDescription: input.detailedDescription.trim(),
      status: input.status,
      availableOnRequest: input.availableOnRequest,
      specifications: input.specifications.map((spec, index) => ({
        ...(spec.key ? { key: spec.key } : {}),
        label: spec.label.trim(),
        fieldType: spec.fieldType,
        unit: spec.unit.trim(),
        required: spec.required,
        displayOrder: spec.displayOrder ?? index,
        options: [...spec.options],
        ...(spec.value !== undefined && spec.value !== null && spec.value !== ''
          ? { value: spec.value }
          : {}),
      })),
      images: input.images.map((item, index) => ({
        ...item,
        title: item.title.trim(),
        displayOrder: item.displayOrder ?? index,
      })),
      documents: input.documents.map((item, index) => ({
        ...item,
        title: item.title.trim(),
        displayOrder: item.displayOrder ?? index,
      })),
    };
  }

  private mapDtoToProduct(dto: ApiProductDto): Product {
    return {
      id: dto.id,
      name: dto.name,
      slug: dto.slug,
      categoryId: dto.categoryId,
      categoryName: dto.categoryName,
      shortDescription: dto.shortDescription,
      detailedDescription: dto.detailedDescription,
      status: dto.status,
      availableOnRequest: Boolean(dto.availableOnRequest),
      specifications: (dto.specifications ?? []).map((spec) => ({
        ...spec,
        options: [...(spec.options ?? [])],
      })),
      images: (dto.images ?? []).map((img) => ({ ...img })),
      documents: (dto.documents ?? []).map((doc) => ({ ...doc })),
      createdAt: dto.createdAt ? dto.createdAt.slice(0, 10) : '',
      updatedAt: dto.updatedAt ? dto.updatedAt.slice(0, 10) : '',
    };
  }
}
