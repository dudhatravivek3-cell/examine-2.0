export type ContentType = 'blog' | 'knowledge' | 'commodity_guide' | 'faq';
export type ContentTypeFilter = 'all' | ContentType;
export type ContentStatus = 'draft' | 'published' | 'archived';
export type ContentStatusFilter = 'all' | ContentStatus;

export interface ContentFeaturedImage {
  readonly fileId: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly storedAt?: string;
  readonly alt: string;
}

export interface RelatedProductSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status?: string;
}

export interface ContentItem {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly contentType: ContentType;
  readonly excerpt: string;
  readonly body: string;
  readonly featuredImage: ContentFeaturedImage | null;
  readonly categoryId: string | null;
  readonly categoryName: string | null;
  readonly relatedProductIds: readonly string[];
  readonly relatedProducts: readonly RelatedProductSummary[];
  readonly tags: readonly string[];
  readonly author: string;
  readonly status: ContentStatus;
  readonly displayOrder: number;
  readonly publishedAt: string | null;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly createdAt?: string;
  readonly updatedAt: string;
}

export interface ContentInput {
  readonly title: string;
  readonly slug?: string;
  readonly contentType: ContentType;
  readonly excerpt?: string;
  readonly body: string;
  readonly featuredImage?: ContentFeaturedImage | null;
  readonly categoryId?: string | null;
  readonly relatedProductIds?: readonly string[];
  readonly tags?: readonly string[];
  readonly author?: string;
  readonly status?: ContentStatus;
  readonly displayOrder?: number;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export interface ContentPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
}

export interface PaginatedContentResult {
  readonly items: readonly ContentItem[];
  readonly meta: ContentPaginationMeta;
}

export interface ListContentParams {
  readonly search?: string;
  readonly contentType?: ContentTypeFilter;
  readonly status?: ContentStatusFilter;
  readonly categoryId?: string;
  readonly productId?: string;
  readonly tag?: string;
  readonly page?: number;
  readonly limit?: number;
}
