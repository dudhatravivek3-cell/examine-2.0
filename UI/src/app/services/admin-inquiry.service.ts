import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse, ApiSuccessResponse } from '../models/auth.model';
import {
  AdminProductInquiry,
  InquiryPaginationMeta,
  InquiryStatus,
  ListInquiriesParams,
  PaginatedInquiriesResult,
} from '../models/public-product.model';

@Injectable({ providedIn: 'root' })
export class AdminInquiryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/inquiries`;

  getInquiries(params: ListInquiriesParams = {}): Observable<PaginatedInquiriesResult> {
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
      .get<ApiSuccessResponse<{ inquiries: AdminProductInquiry[] }, InquiryPaginationMeta>>(
        this.baseUrl,
        { params: httpParams },
      )
      .pipe(
        map((res) => {
          const inquiries = res.data.inquiries.map((item) => ({
            ...item,
            createdAt: item.createdAt ? item.createdAt.slice(0, 10) : '',
            updatedAt: item.updatedAt ? item.updatedAt.slice(0, 10) : '',
          }));
          const fallbackMeta: InquiryPaginationMeta = {
            page: params.page ?? 1,
            limit: params.limit ?? 10,
            total: inquiries.length,
            totalPages: inquiries.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPrevPage: false,
            status: params.status ?? 'all',
            productId: params.productId && params.productId !== 'all' ? params.productId : '',
            search: trimmedSearch ?? '',
          };
          return {
            inquiries,
            meta: res.meta ?? fallbackMeta,
          };
        }),
      );
  }

  getInquiryById(id: string): Observable<AdminProductInquiry> {
    return this.http
      .get<ApiSuccessResponse<{ inquiry: AdminProductInquiry }>>(`${this.baseUrl}/${id}`)
      .pipe(
        map((res) => ({
          ...res.data.inquiry,
          createdAt: res.data.inquiry.createdAt ? res.data.inquiry.createdAt.slice(0, 10) : '',
          updatedAt: res.data.inquiry.updatedAt ? res.data.inquiry.updatedAt.slice(0, 10) : '',
        })),
      );
  }

  updateStatus(id: string, status: InquiryStatus): Observable<AdminProductInquiry> {
    return this.http
      .patch<ApiSuccessResponse<{ inquiry: AdminProductInquiry }>>(`${this.baseUrl}/${id}/status`, {
        status,
      })
      .pipe(
        map((res) => ({
          ...res.data.inquiry,
          createdAt: res.data.inquiry.createdAt ? res.data.inquiry.createdAt.slice(0, 10) : '',
          updatedAt: res.data.inquiry.updatedAt ? res.data.inquiry.updatedAt.slice(0, 10) : '',
        })),
      );
  }

  extractErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to reach the server. Please verify the API is running.';
      }
      const apiBody = error.error as Partial<ApiErrorResponse> | null;
      const apiMsg = apiBody?.error?.message;
      if (error.status === 401) {
        return 'Your admin session has expired. Please sign in again.';
      }
      if (typeof apiMsg === 'string' && apiMsg.trim().length > 0) {
        return apiMsg;
      }
    }
    return 'Unable to complete inquiry request. Please try again.';
  }
}
