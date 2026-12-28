import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { authTokenInterceptor } from '../../../core/interceptors/auth-token.interceptor';
import { ApiProductCategoryDto } from '../../../models/product-category.model';
import { ApiProductDto } from '../../../models/product.model';
import { AdminAuthService } from '../../../services/admin-auth.service';
import {
  AdminProductsComponent,
  PRODUCT_SEARCH_DEBOUNCE_MS,
} from './admin-products.component';

const PRODUCTS_API = `${environment.apiBaseUrl}/admin/products`;
const ACTIVE_CATEGORIES_URL = `${environment.apiBaseUrl}/admin/categories?page=1&limit=100&status=active`;
const UPLOADS_API = `${environment.apiBaseUrl}/uploads`;

const ACTIVE_CAT: ApiProductCategoryDto = {
  id: '507f1f77bcf86cd799439011',
  name: 'Agricultural Commodities',
  slug: 'agricultural-commodities',
  description: 'Bulk grains and oilseeds.',
  isActive: true,
  createdAt: '2026-12-20T00:00:00.000Z',
  updatedAt: '2026-12-20T00:00:00.000Z',
};

const INACTIVE_CAT: ApiProductCategoryDto = {
  id: '507f1f77bcf86cd799439099',
  name: 'Inactive Legacy',
  slug: 'inactive-legacy',
  description: 'Inactive category.',
  isActive: false,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

const SAMPLE_PRODUCT: ApiProductDto = {
  id: '507f1f77bcf86cd799439101',
  name: 'Groundnuts',
  slug: 'groundnuts',
  categoryId: ACTIVE_CAT.id,
  categoryName: ACTIVE_CAT.name,
  shortDescription: 'Export-grade raw and blanched groundnuts.',
  detailedDescription:
    'Cleaned, graded, and moisture-checked groundnut lots prepared for international export.',
  status: 'published',
  availableOnRequest: false,
  specifications: [
    {
      key: 'moisture_content',
      label: 'Moisture Content',
      fieldType: 'number',
      unit: '%',
      required: true,
      displayOrder: 1,
      options: [],
      value: 7.5,
    },
  ],
  images: [
    {
      fileId: '11111111-1111-4111-8111-111111111111.png',
      category: 'images',
      title: 'sample.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      storedAt: '2026-12-28T10:00:00.000Z',
      displayOrder: 0,
    },
  ],
  documents: [],
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
};

describe('AdminProductsComponent (API Integration)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.setItem(
      'examine_admin_session',
      JSON.stringify({
        accessToken: 'header.payload.sig',
        expiresAtMs: Date.now() + 3600_000,
        user: {
          id: '507f1f77bcf86cd799439001',
          name: 'Root Admin',
          email: 'root@examine.example',
          role: 'super_admin',
        },
      }),
    );

    await TestBed.configureTestingModule({
      imports: [AdminProductsComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        { provide: PRODUCT_SEARCH_DEBOUNCE_MS, useValue: 0 },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      httpMock.verify();
    } finally {
      sessionStorage.clear();
      TestBed.resetTestingModule();
    }
  });

  function flushActiveCategories(categories: ApiProductCategoryDto[] = [ACTIVE_CAT]): void {
    const req = httpMock.expectOne(ACTIVE_CATEGORIES_URL);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe('Bearer header.payload.sig');
    req.flush({
      success: true,
      message: 'Product categories retrieved successfully',
      data: { categories },
      meta: {
        page: 1,
        limit: 100,
        total: categories.length,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
        status: 'active',
        search: '',
      },
    });
  }

  function flushProductsList(
    products: ApiProductDto[],
    meta: Partial<{
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
      status: 'all' | 'draft' | 'published' | 'archived';
      categoryId: string;
      search: string;
    }> = {},
    expectedQuery = 'page=1&limit=10&status=all',
  ): void {
    const req = httpMock.expectOne(`${PRODUCTS_API}?${expectedQuery}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe('Bearer header.payload.sig');

    const total = meta.total ?? products.length;
    const limit = meta.limit ?? 10;
    const totalPages = meta.totalPages ?? (total === 0 ? 0 : Math.ceil(total / limit));
    const page = meta.page ?? 1;

    req.flush({
      success: true,
      message: 'Products retrieved successfully',
      data: { products },
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: meta.hasNextPage ?? page < totalPages,
        hasPrevPage: meta.hasPrevPage ?? page > 1,
        status: meta.status ?? 'all',
        categoryId: meta.categoryId ?? '',
        search: meta.search ?? '',
      },
    });
  }

  it('should load products and active-only categories from API and support search/filter/pagination', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    expect(el.querySelector('app-loading')).not.toBeNull();
    flushProductsList([SAMPLE_PRODUCT], { total: 12, totalPages: 2, hasNextPage: true });
    flushActiveCategories([ACTIVE_CAT, INACTIVE_CAT]);
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.product-row').length).toBe(1);
    expect(el.textContent).toContain('Groundnuts');
    expect(el.textContent).toContain('1 specs');
    expect(el.textContent).toContain('1 files');

    const filterOpts = Array.from(el.querySelectorAll('#product-category-filter option')).map((o) =>
      o.textContent?.trim(),
    );
    expect(filterOpts).toEqual(['All Categories', 'Agricultural Commodities']);

    const nextBtn = Array.from(el.querySelectorAll('.pagination-controls button')).find((b) =>
      b.textContent?.includes('Next'),
    ) as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();

    flushProductsList(
      [SAMPLE_PRODUCT],
      { page: 2, total: 12, totalPages: 2, hasNextPage: false, hasPrevPage: true },
      'page=2&limit=10&status=all',
    );
    fixture.detectChanges();

    const catSelect = el.querySelector('#product-category-filter') as HTMLSelectElement;
    catSelect.value = ACTIVE_CAT.id;
    catSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    flushProductsList(
      [SAMPLE_PRODUCT],
      { page: 1, total: 1, totalPages: 1, categoryId: ACTIVE_CAT.id },
      `page=1&limit=10&status=all&categoryId=${ACTIVE_CAT.id}`,
    );
    fixture.detectChanges();

    const searchInput = el.querySelector('#product-search') as HTMLInputElement;
    searchInput.value = 'none';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    flushProductsList(
      [],
      { page: 1, total: 0, totalPages: 0, categoryId: ACTIVE_CAT.id, search: 'none' },
      `page=1&limit=10&status=all&search=none&categoryId=${ACTIVE_CAT.id}`,
    );
    fixture.detectChanges();
    expect(el.querySelector('app-empty-state')?.textContent).toContain('No matching products');
  });

  it('should validate required fields, configure specifications, upload media, and create product via POST', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushProductsList([]);
    flushActiveCategories();
    fixture.detectChanges();

    const addBtn = el.querySelector('.products-header app-button button') as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();

    const form = el.querySelector('form.product-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const errors = Array.from(el.querySelectorAll('.form-error')).map((e) => e.textContent?.trim());
    expect(errors).toEqual([
      'Product name is required.',
      'Active category selection is required.',
      'Short description is required.',
      'Detailed description is required.',
    ]);

    (el.querySelector('#product-name') as HTMLInputElement).value = 'Groundnuts';
    el.querySelector('#product-name')!.dispatchEvent(new Event('input'));
    const catSelect = el.querySelector('#product-category') as HTMLSelectElement;
    catSelect.value = ACTIVE_CAT.id;
    catSelect.dispatchEvent(new Event('change'));
    (el.querySelector('#product-short-description') as HTMLTextAreaElement).value =
      'Export-grade raw and blanched groundnuts.';
    el.querySelector('#product-short-description')!.dispatchEvent(new Event('input'));
    (el.querySelector('#product-detailed-description') as HTMLTextAreaElement).value =
      'Cleaned, graded, and moisture-checked groundnut lots prepared for international export.';
    el.querySelector('#product-detailed-description')!.dispatchEvent(new Event('input'));

    const addSpecBtn = Array.from(el.querySelectorAll('.section-head button')).find((b) =>
      b.textContent?.includes('Add Specification'),
    ) as HTMLButtonElement;
    addSpecBtn.click();
    fixture.detectChanges();

    (el.querySelector('input[aria-label="Specification label"]') as HTMLInputElement).value =
      'Moisture Content';
    el.querySelector('input[aria-label="Specification label"]')!.dispatchEvent(new Event('input'));
    const specType = el.querySelector('select[aria-label="Specification type"]') as HTMLSelectElement;
    specType.value = 'number';
    specType.dispatchEvent(new Event('change'));
    (el.querySelector('input[aria-label="Specification unit"]') as HTMLInputElement).value = '%';
    el.querySelector('input[aria-label="Specification unit"]')!.dispatchEvent(new Event('input'));

    const fileInputs = Array.from(
      el.querySelectorAll('.upload-picker input[type="file"]'),
    ) as HTMLInputElement[];
    const imageFile = new File([new Uint8Array([137, 80, 78, 71])], 'bag.png', {
      type: 'image/png',
    });
    Object.defineProperty(fileInputs[0], 'files', { value: [imageFile], configurable: true });
    fileInputs[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const uploadImgReq = httpMock.expectOne(`${UPLOADS_API}/image`);
    expect(uploadImgReq.request.method).toBe('POST');
    uploadImgReq.flush({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        fileId: '11111111-1111-4111-8111-111111111111.png',
        category: 'images',
        mimeType: 'image/png',
        sizeBytes: 1024,
        storedAt: '2026-12-28T10:00:00.000Z',
      },
    });
    fixture.detectChanges();

    const previewBtn = Array.from(el.querySelectorAll('.media-item button')).find((b) =>
      b.textContent?.includes('Preview'),
    ) as HTMLButtonElement;
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:mock-preview';
    URL.revokeObjectURL = () => undefined;

    previewBtn.click();
    fixture.detectChanges();
    const blobReq = httpMock.expectOne(
      `${UPLOADS_API}/images/11111111-1111-4111-8111-111111111111.png`,
    );
    expect(blobReq.request.headers.get('Authorization')).toBe('Bearer header.payload.sig');
    blobReq.flush(new Blob(['img'], { type: 'image/png' }));
    fixture.detectChanges();

    expect(el.querySelector('.preview-image')).not.toBeNull();
    (el.querySelector('button[aria-label="Close preview"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    URL.createObjectURL = origCreateObjectUrl;
    URL.revokeObjectURL = origRevokeObjectUrl;

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const createReq = httpMock.expectOne(PRODUCTS_API);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body.specifications[0].label).toBe('Moisture Content');
    expect(createReq.request.body.images.length).toBe(1);
    createReq.flush(
      {
        success: true,
        message: 'Product created successfully',
        data: { product: SAMPLE_PRODUCT },
      },
      { status: 201, statusText: 'Created' },
    );
    fixture.detectChanges();

    flushProductsList([SAMPLE_PRODUCT]);
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Product "Groundnuts" created.',
    );
  });

  it('should refresh via GET /:id, update via PUT /:id, and change status via PATCH /:id/status', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushProductsList([SAMPLE_PRODUCT]);
    flushActiveCategories();
    fixture.detectChanges();

    (el.querySelector('button[aria-label="Edit Groundnuts"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const detailReq = httpMock.expectOne(`${PRODUCTS_API}/${SAMPLE_PRODUCT.id}`);
    expect(detailReq.request.method).toBe('GET');
    detailReq.flush({
      success: true,
      message: 'Product retrieved successfully',
      data: { product: SAMPLE_PRODUCT },
    });
    fixture.detectChanges();

    const shortDesc = el.querySelector('#product-short-description') as HTMLTextAreaElement;
    shortDesc.value = 'Updated short groundnuts summary.';
    shortDesc.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (el.querySelector('form.product-form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const putReq = httpMock.expectOne(`${PRODUCTS_API}/${SAMPLE_PRODUCT.id}`);
    expect(putReq.request.method).toBe('PUT');
    const updatedProduct: ApiProductDto = {
      ...SAMPLE_PRODUCT,
      shortDescription: 'Updated short groundnuts summary.',
    };
    putReq.flush({
      success: true,
      message: 'Product updated successfully',
      data: { product: updatedProduct },
    });
    fixture.detectChanges();
    flushProductsList([updatedProduct]);
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Product "Groundnuts" updated.',
    );

    (el.querySelector('button[aria-label="Archive Groundnuts"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const confirmBtn = Array.from(el.querySelectorAll('[role="alertdialog"] button')).find((b) =>
      b.textContent?.includes('Confirm Archive'),
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    const patchReq = httpMock.expectOne(`${PRODUCTS_API}/${SAMPLE_PRODUCT.id}/status`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ status: 'archived' });
    const archivedProduct: ApiProductDto = { ...updatedProduct, status: 'archived' };
    patchReq.flush({
      success: true,
      message: 'Product status updated to archived',
      data: { product: archivedProduct },
    });
    fixture.detectChanges();
    flushProductsList([archivedProduct]);
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain('Archived');
  });

  it('should handle network retry and 401 session expiry cleanly', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    const authService = TestBed.inject(AdminAuthService);
    fixture.detectChanges();

    const failedProducts = httpMock.expectOne(`${PRODUCTS_API}?page=1&limit=10&status=all`);
    failedProducts.error(new ProgressEvent('error'));
    const failedCats = httpMock.expectOne(ACTIVE_CATEGORIES_URL);
    failedCats.error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(el.querySelector('.error-state')?.textContent).toContain('Unable to reach the server');
    expect(el.textContent).toContain('Active categories could not be loaded');

    (el.querySelector('.error-state app-button button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const expiredReq = httpMock.expectOne(`${PRODUCTS_API}?page=1&limit=10&status=all`);
    expiredReq.flush(
      { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Token expired' } },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(authService.isAuthenticated()).toBe(false);
  });
});
