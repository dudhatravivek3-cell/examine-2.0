import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse, ApiSuccessResponse } from '../models/auth.model';
import {
  ListPublicProductsParams,
  PaginatedPublicProductsResult,
  ProductInquiryInput,
  ProductInquiryReceipt,
  PublicAvailabilityStatus,
  PublicCategory,
  PublicPaginationMeta,
  PublicProduct,
} from '../models/public-product.model';

@Injectable({ providedIn: 'root' })
export class PublicProductService {
  private readonly http = inject(HttpClient);
  private readonly productsUrl = `${environment.apiBaseUrl}/products`;
  private readonly inquiriesUrl = `${environment.apiBaseUrl}/inquiries`;

  getCategories(): Observable<PublicCategory[]> {
    return this.http
      .get<ApiSuccessResponse<{ categories: PublicCategory[] }>>(`${this.productsUrl}/categories`)
      .pipe(map((res) => res.data.categories));
  }

  getProducts(params: ListPublicProductsParams = {}): Observable<PaginatedPublicProductsResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 12));

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      httpParams = httpParams.set('search', trimmedSearch);
    }
    if (params.categoryId && params.categoryId !== 'all') {
      httpParams = httpParams.set('categoryId', params.categoryId);
    }

    return this.http
      .get<ApiSuccessResponse<{ products: PublicProduct[] }, PublicPaginationMeta>>(
        this.productsUrl,
        { params: httpParams },
      )
      .pipe(
        map((res) => {
          const products = res.data.products;
          const fallbackMeta: PublicPaginationMeta = {
            page: params.page ?? 1,
            limit: params.limit ?? 12,
            total: products.length,
            totalPages: products.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPrevPage: false,
          };
          return {
            products,
            meta: res.meta ?? fallbackMeta,
          };
        }),
      );
  }

  getProductBySlug(slugOrId: string): Observable<PublicProduct> {
    return this.http
      .get<ApiSuccessResponse<{ product: PublicProduct }>>(`${this.productsUrl}/${slugOrId}`)
      .pipe(map((res) => res.data.product));
  }

  getPublicMediaUrl(slug: string, category: 'images' | 'documents', fileId: string): string {
    return `${this.productsUrl}/${slug}/media/${category}/${fileId}`;
  }

  getPublicDocumentUrl(slug: string, fileId: string, download = false): string {
    const base = this.getPublicMediaUrl(slug, 'documents', fileId);
    return download ? `${base}?download=1` : base;
  }

  isViewableDocument(mimeType: string): boolean {
    return mimeType === 'application/pdf' || mimeType === 'text/plain';
  }

  documentTypeLabel(mimeType: string): string {
    if (mimeType === 'application/pdf') return 'PDF';
    if (mimeType === 'text/plain') return 'TXT';
    return 'FILE';
  }

  submitInquiry(input: ProductInquiryInput): Observable<ProductInquiryReceipt> {
    return this.http
      .post<ApiSuccessResponse<{ inquiry: ProductInquiryReceipt }>>(this.inquiriesUrl, {
        ...input,
        name: input.name.trim(),
        company: input.company?.trim() ?? '',
        email: input.email.trim(),
        phone: input.phone.trim(),
        country: input.country.trim(),
        quantity: Number(input.quantity),
        unit: input.unit.trim(),
        message: input.message?.trim() ?? '',
        website: input.website ?? '',
      })
      .pipe(map((res) => res.data.inquiry));
  }

  availabilityLabel(status: PublicAvailabilityStatus): string {
    if (status === 'available') return 'Available';
    if (status === 'available_on_request') return 'Available on Request';
    return 'Currently Unavailable';
  }

  availabilityBadgeVariant(status: PublicAvailabilityStatus): 'success' | 'bronze' | 'neutral' {
    if (status === 'available') return 'success';
    if (status === 'available_on_request') return 'bronze';
    return 'neutral';
  }

  extractErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to reach the server. Please check your connection and try again.';
      }
      const apiBody = error.error as Partial<ApiErrorResponse> | null;
      const apiMsg = apiBody?.error?.message;
      const details = apiBody?.error?.details;
      if (error.status === 404) {
        return apiMsg || 'The requested product could not be found.';
      }
      if (error.status === 429) {
        return apiMsg || 'Too many requests. Please wait a moment and try again.';
      }
      if (error.status === 400 && Array.isArray(details) && details.length > 0) {
        return details.map((d) => d.message).join(' ');
      }
      if (typeof apiMsg === 'string' && apiMsg.trim().length > 0) {
        return apiMsg;
      }
    }
    return 'Request failed. Please try again.';
  }
}
