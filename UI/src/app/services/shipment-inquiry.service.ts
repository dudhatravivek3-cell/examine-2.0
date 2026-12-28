import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse, ApiSuccessResponse } from '../models/auth.model';
import {
  AdminShipmentInquiry,
  CreateShipmentInquiryInput,
  ListShipmentInquiriesParams,
  PaginatedShipmentInquiriesResult,
  ShipmentInquiryPaginationMeta,
  ShipmentInquiryReceipt,
  ShipmentInquiryStatus,
} from '../models/shipment-inquiry.model';

@Injectable({ providedIn: 'root' })
export class ShipmentInquiryService {
  private readonly http = inject(HttpClient);
  private readonly publicUrl = `${environment.apiBaseUrl}/export-inquiries`;
  private readonly adminUrl = `${environment.apiBaseUrl}/admin/export-inquiries`;

  submitShipmentInquiry(input: CreateShipmentInquiryInput): Observable<ShipmentInquiryReceipt> {
    const payload: Record<string, unknown> = {
      contactName: input.contactName.trim(),
      companyName: input.companyName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      country: input.country.trim(),
      productName: input.productName.trim(),
      quantity: Number(input.quantity),
      unit: input.unit.trim(),
      origin: input.origin.trim(),
      destination: input.destination.trim(),
      requiredServices: [...input.requiredServices],
      additionalRequirements: input.additionalRequirements?.trim() ?? '',
      website: input.website ?? '',
    };

    const trimmedDate = input.expectedShipmentDate?.trim();
    if (trimmedDate) {
      payload['expectedShipmentDate'] = trimmedDate;
    }

    return this.http
      .post<ApiSuccessResponse<{ inquiry: ShipmentInquiryReceipt }>>(this.publicUrl, payload)
      .pipe(map((res) => res.data.inquiry));
  }

  getAdminInquiries(
    params: ListShipmentInquiriesParams = {},
  ): Observable<PaginatedShipmentInquiriesResult> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('limit', String(params.limit ?? 10))
      .set('status', params.status ?? 'all');

    const search = params.search?.trim();
    if (search) {
      httpParams = httpParams.set('search', search);
    }
    const country = params.country?.trim();
    if (country) {
      httpParams = httpParams.set('country', country);
    }

    return this.http
      .get<
        ApiSuccessResponse<{ inquiries: AdminShipmentInquiry[] }, ShipmentInquiryPaginationMeta>
      >(this.adminUrl, { params: httpParams })
      .pipe(
        map((res) => {
          const inquiries = res.data.inquiries.map((item) => this.mapDates(item));
          const fallbackMeta: ShipmentInquiryPaginationMeta = {
            page: params.page ?? 1,
            limit: params.limit ?? 10,
            total: inquiries.length,
            totalPages: inquiries.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPrevPage: false,
            status: params.status ?? 'all',
            country: country ?? '',
            search: search ?? '',
          };
          return { inquiries, meta: res.meta ?? fallbackMeta };
        }),
      );
  }

  getAdminInquiryById(id: string): Observable<AdminShipmentInquiry> {
    return this.http
      .get<ApiSuccessResponse<{ inquiry: AdminShipmentInquiry }>>(`${this.adminUrl}/${id}`)
      .pipe(map((res) => this.mapDates(res.data.inquiry)));
  }

  updateAdminInquiry(
    id: string,
    patch: { status?: ShipmentInquiryStatus; internalRemarks?: string },
  ): Observable<AdminShipmentInquiry> {
    return this.http
      .patch<ApiSuccessResponse<{ inquiry: AdminShipmentInquiry }>>(`${this.adminUrl}/${id}`, patch)
      .pipe(map((res) => this.mapDates(res.data.inquiry)));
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
        return 'Your admin session has expired. Please sign in again.';
      }
      if (error.status === 429) {
        return apiMsg || 'Too many inquiries submitted. Please wait and try again.';
      }
      if (error.status === 400 && Array.isArray(details) && details.length > 0) {
        return details.map((d) => d.message).join(' ');
      }
      if (typeof apiMsg === 'string' && apiMsg.trim().length > 0) {
        return apiMsg;
      }
    }
    return 'Unable to process shipment inquiry. Please try again.';
  }

  private mapDates(item: AdminShipmentInquiry): AdminShipmentInquiry {
    return {
      ...item,
      expectedShipmentDate: item.expectedShipmentDate
        ? item.expectedShipmentDate.slice(0, 10)
        : null,
      createdAt: item.createdAt ? item.createdAt.slice(0, 10) : '',
      updatedAt: item.updatedAt ? item.updatedAt.slice(0, 10) : '',
    };
  }
}
