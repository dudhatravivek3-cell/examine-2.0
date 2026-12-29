import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse, ApiSuccessResponse } from '../models/auth.model';
import {
  ContentInput,
  ContentItem,
  ContentPaginationMeta,
  ContentStatus,
  ContentType,
  ListContentParams,
  PaginatedContentResult,
} from '../models/content.model';
import { UploadedFileMetadata } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
  private readonly adminUrl = `${environment.apiBaseUrl}/admin/content`;
  private readonly publicUrl = `${environment.apiBaseUrl}/content`;
  private readonly uploadUrl = `${environment.apiBaseUrl}/uploads/image`;

  // Admin endpoints
  getAdminList(params: ListContentParams = {}): Observable<PaginatedContentResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 10));
    if (params.search?.trim()) httpParams = httpParams.set('search', params.search.trim());
    if (params.contentType && params.contentType !== 'all') {
      httpParams = httpParams.set('contentType', params.contentType);
    }
    if (params.status && params.status !== 'all') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params.categoryId && params.categoryId !== 'all') {
      httpParams = httpParams.set('categoryId', params.categoryId);
    }

    return this.http
      .get<ApiSuccessResponse<{ items: ContentItem[] }, ContentPaginationMeta>>(this.adminUrl, {
        params: httpParams,
      })
      .pipe(
        map((res) => ({
          items: res.data.items,
          meta: res.meta ?? this.emptyMeta(params.page ?? 1, params.limit ?? 10, res.data.items.length),
        })),
      );
  }

  getAdminById(id: string): Observable<ContentItem> {
    return this.http
      .get<ApiSuccessResponse<{ item: ContentItem }>>(`${this.adminUrl}/${id}`)
      .pipe(map((res) => res.data.item));
  }

  create(input: ContentInput): Observable<ContentItem> {
    return this.http
      .post<ApiSuccessResponse<{ item: ContentItem }>>(this.adminUrl, input)
      .pipe(map((res) => res.data.item));
  }

  update(id: string, input: ContentInput): Observable<ContentItem> {
    return this.http
      .put<ApiSuccessResponse<{ item: ContentItem }>>(`${this.adminUrl}/${id}`, input)
      .pipe(map((res) => res.data.item));
  }

  setStatus(id: string, status: ContentStatus): Observable<ContentItem> {
    return this.http
      .patch<ApiSuccessResponse<{ item: ContentItem }>>(`${this.adminUrl}/${id}/status`, { status })
      .pipe(map((res) => res.data.item));
  }

  uploadFeaturedImage(file: File): Observable<UploadedFileMetadata> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http
      .post<ApiSuccessResponse<{ file: UploadedFileMetadata }>>(this.uploadUrl, formData)
      .pipe(map((res) => res.data.file));
  }

  // Public endpoints
  getPublicList(params: ListContentParams = {}): Observable<PaginatedContentResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 12));
    if (params.search?.trim()) httpParams = httpParams.set('search', params.search.trim());
    if (params.contentType && params.contentType !== 'all') {
      httpParams = httpParams.set('contentType', params.contentType);
    }
    if (params.categoryId && params.categoryId !== 'all') {
      httpParams = httpParams.set('categoryId', params.categoryId);
    }
    if (params.productId) {
      httpParams = httpParams.set('productId', params.productId);
    }
    if (params.tag?.trim()) {
      httpParams = httpParams.set('tag', params.tag.trim());
    }

    return this.http
      .get<ApiSuccessResponse<{ items: ContentItem[] }, ContentPaginationMeta>>(this.publicUrl, {
        params: httpParams,
      })
      .pipe(
        map((res) => ({
          items: res.data.items,
          meta: res.meta ?? this.emptyMeta(params.page ?? 1, params.limit ?? 12, res.data.items.length),
        })),
      );
  }

  getPublicFaqs(categoryId?: string): Observable<ContentItem[]> {
    let httpParams = new HttpParams();
    if (categoryId && categoryId !== 'all') {
      httpParams = httpParams.set('categoryId', categoryId);
    }
    return this.http
      .get<ApiSuccessResponse<{ items: ContentItem[] }>>(`${this.publicUrl}/faqs`, {
        params: httpParams,
      })
      .pipe(map((res) => res.data.items));
  }

  getPublicBySlug(slug: string): Observable<{ item: ContentItem; related: ContentItem[] }> {
    return this.http
      .get<ApiSuccessResponse<{ item: ContentItem; related: ContentItem[] }>>(
        `${this.publicUrl}/${slug}`,
      )
      .pipe(map((res) => res.data));
  }

  getPublicImageUrl(slug: string, fileId: string): string {
    return `${this.publicUrl}/${slug}/media/image/${fileId}`;
  }

  contentTypeLabel(type: ContentType): string {
    switch (type) {
      case 'blog':
        return 'Blog';
      case 'knowledge':
        return 'Knowledge Centre';
      case 'commodity_guide':
        return 'Commodity Guide';
      case 'faq':
        return 'FAQ';
    }
  }

  statusLabel(status: ContentStatus): string {
    return status === 'published' ? 'Published' : status === 'archived' ? 'Archived' : 'Draft';
  }

  statusBadgeVariant(status: ContentStatus): 'success' | 'bronze' | 'neutral' {
    return status === 'published' ? 'success' : status === 'draft' ? 'bronze' : 'neutral';
  }

  extractErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return 'Unable to reach the server. Please try again.';
      const body = error.error as Partial<ApiErrorResponse> | null;
      const details = body?.error?.details;
      if (error.status === 400 && Array.isArray(details) && details.length > 0) {
        return details.map((d) => d.message).join(' ');
      }
      if (typeof body?.error?.message === 'string' && body.error.message.trim()) {
        return body.error.message;
      }
    }
    return 'Request failed. Please try again.';
  }

  private emptyMeta(page: number, limit: number, count: number): ContentPaginationMeta {
    return {
      page,
      limit,
      total: count,
      totalPages: count > 0 ? 1 : 0,
      hasNextPage: false,
      hasPrevPage: false,
    };
  }
}
