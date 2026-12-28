export type ShipmentInquiryStatus =
  | 'new'
  | 'reviewing'
  | 'quoted'
  | 'approved'
  | 'rejected'
  | 'closed';

export type ShipmentInquiryStatusFilter = 'all' | ShipmentInquiryStatus;

export interface CreateShipmentInquiryInput {
  readonly contactName: string;
  readonly companyName: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unit: string;
  readonly origin: string;
  readonly destination: string;
  readonly expectedShipmentDate?: string;
  readonly requiredServices: readonly string[];
  readonly additionalRequirements?: string;
  readonly website?: string;
}

export interface ShipmentInquiryReceipt {
  readonly referenceCode: string;
  readonly productName: string;
  readonly createdAt: string;
}

export interface AdminShipmentInquiry {
  readonly id: string;
  readonly referenceCode: string;
  readonly contactName: string;
  readonly companyName: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unit: string;
  readonly origin: string;
  readonly destination: string;
  readonly expectedShipmentDate: string | null;
  readonly requiredServices: readonly string[];
  readonly additionalRequirements: string;
  readonly status: ShipmentInquiryStatus;
  readonly internalRemarks: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ShipmentInquiryPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
  readonly status: ShipmentInquiryStatusFilter;
  readonly country: string;
  readonly search: string;
}

export interface ListShipmentInquiriesParams {
  readonly search?: string;
  readonly status?: ShipmentInquiryStatusFilter;
  readonly country?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface PaginatedShipmentInquiriesResult {
  readonly inquiries: readonly AdminShipmentInquiry[];
  readonly meta: ShipmentInquiryPaginationMeta;
}
