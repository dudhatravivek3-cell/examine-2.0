import { ProductMediaItem, ProductSpecification } from './product.model';

export type PublicAvailabilityStatus =
  | 'available'
  | 'available_on_request'
  | 'currently_unavailable';

export type InquiryStatus = 'new' | 'reviewed' | 'closed';
export type InquiryStatusFilter = 'all' | InquiryStatus;

export interface PublicCategory {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
}

export interface PublicProduct {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly shortDescription: string;
  readonly detailedDescription: string;
  readonly specifications: readonly ProductSpecification[];
  readonly images: readonly ProductMediaItem[];
  readonly documents: readonly ProductMediaItem[];
  readonly availabilityStatus: PublicAvailabilityStatus;
  readonly updatedAt: string;
}

export interface PublicPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
}

export interface ListPublicProductsParams {
  readonly search?: string;
  readonly categoryId?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface PaginatedPublicProductsResult {
  readonly products: readonly PublicProduct[];
  readonly meta: PublicPaginationMeta;
}

export interface ProductInquiryInput {
  readonly productId: string;
  readonly name: string;
  readonly company?: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly quantity: number;
  readonly unit: string;
  readonly message?: string;
  readonly website?: string;
}

export interface ProductInquiryReceipt {
  readonly referenceCode: string;
  readonly productName: string;
  readonly createdAt: string;
}

export interface AdminProductInquiry {
  readonly id: string;
  readonly referenceCode: string;
  readonly productId: string;
  readonly productName: string;
  readonly name: string;
  readonly company: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  readonly quantity: number;
  readonly unit: string;
  readonly message: string;
  readonly status: InquiryStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InquiryPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
  readonly status: InquiryStatusFilter;
  readonly productId: string;
  readonly search: string;
}

export interface ListInquiriesParams {
  readonly search?: string;
  readonly status?: InquiryStatusFilter;
  readonly productId?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface PaginatedInquiriesResult {
  readonly inquiries: readonly AdminProductInquiry[];
  readonly meta: InquiryPaginationMeta;
}
