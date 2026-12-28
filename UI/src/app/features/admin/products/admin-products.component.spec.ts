import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { authTokenInterceptor } from '../../../core/interceptors/auth-token.interceptor';
import { ApiProductCategoryDto } from '../../../models/product-category.model';
import { PRODUCT_MOCK_DELAY_MS, ProductService } from '../../../services/product.service';
import { AdminProductsComponent } from './admin-products.component';

const ACTIVE_CATEGORIES_URL = `${environment.apiBaseUrl}/admin/categories?page=1&limit=100&status=active`;

const ACTIVE_CAT_1: ApiProductCategoryDto = {
  id: '507f1f77bcf86cd799439011',
  name: 'Agricultural Commodities',
  slug: 'agricultural-commodities',
  description: 'Bulk grains and oilseeds.',
  isActive: true,
  createdAt: '2026-12-20T00:00:00.000Z',
  updatedAt: '2026-12-20T00:00:00.000Z',
};

const ACTIVE_CAT_2: ApiProductCategoryDto = {
  id: '507f1f77bcf86cd799439012',
  name: 'Groundnuts',
  slug: 'groundnuts',
  description: 'Export-grade groundnuts.',
  isActive: true,
  createdAt: '2026-12-21T00:00:00.000Z',
  updatedAt: '2026-12-21T00:00:00.000Z',
};

const INACTIVE_CAT: ApiProductCategoryDto = {
  id: '507f1f77bcf86cd799439099',
  name: 'Inactive Legacy Category',
  slug: 'inactive-legacy',
  description: 'Should be excluded from selection.',
  isActive: false,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

describe('AdminProductsComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.setItem(
      'examine_admin_session',
      JSON.stringify({
        accessToken: 'a.b.c',
        expiresAtMs: Date.now() + 3600_000,
        user: { id: '1', name: 'Root Admin', email: 'root@examine.example', role: 'super_admin' },
      }),
    );

    await TestBed.configureTestingModule({
      imports: [AdminProductsComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        { provide: PRODUCT_MOCK_DELAY_MS, useValue: 0 },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  function flushActiveCategories(categories: ApiProductCategoryDto[] = [ACTIVE_CAT_1, ACTIVE_CAT_2]): void {
    const req = httpMock.expectOne(ACTIVE_CATEGORIES_URL);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe('Bearer a.b.c');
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

  it('should show loading state initially, load active categories from API, and list mock products', async () => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [AdminProductsComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        { provide: PRODUCT_MOCK_DELAY_MS, useValue: 120 },
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);

    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;

    fixture.detectChanges();
    expect(el.querySelector('app-loading')).not.toBeNull();

    flushActiveCategories([ACTIVE_CAT_1, ACTIVE_CAT_2, INACTIVE_CAT]);
    await vi.advanceTimersByTimeAsync(120);
    fixture.detectChanges();

    expect(el.querySelector('app-loading')).toBeNull();
    expect(el.querySelectorAll('tr.product-row').length).toBe(3);

    const filterOptions = Array.from(
      el.querySelectorAll('#product-category-filter option'),
    ).map((opt) => opt.textContent?.trim());
    expect(filterOptions).toEqual([
      'All Categories',
      'Agricultural Commodities',
      'Groundnuts',
    ]);
  });

  it('should validate required fields and create a product using an active category', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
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

    const nameInput = el.querySelector('#product-name') as HTMLInputElement;
    const catSelect = el.querySelector('#product-category') as HTMLSelectElement;
    const shortInput = el.querySelector('#product-short-description') as HTMLTextAreaElement;
    const detailInput = el.querySelector('#product-detailed-description') as HTMLTextAreaElement;
    const statusSelect = el.querySelector('#product-status') as HTMLSelectElement;

    nameInput.value = 'Groundnuts';
    nameInput.dispatchEvent(new Event('input'));
    catSelect.value = ACTIVE_CAT_2.id;
    catSelect.dispatchEvent(new Event('change'));
    shortInput.value = 'Export-grade bold and Java groundnuts.';
    shortInput.dispatchEvent(new Event('input'));
    detailInput.value = 'Cleaned, graded, and moisture-checked groundnut lots prepared for international export.';
    detailInput.dispatchEvent(new Event('input'));
    statusSelect.value = 'published';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelectorAll('tr.product-row').length).toBe(4);
    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Product "Groundnuts" created.',
    );
  });

  it('should search, filter by category and status, and edit product descriptions', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushActiveCategories();
    fixture.detectChanges();

    const editBtn = el.querySelector(
      'button[aria-label="Edit Refined Grain Export Lot"]',
    ) as HTMLButtonElement;
    editBtn.click();
    fixture.detectChanges();

    const shortInput = el.querySelector('#product-short-description') as HTMLTextAreaElement;
    shortInput.value = 'Updated short export summary.';
    shortInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = el.querySelector('form.product-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Product "Refined Grain Export Lot" updated.',
    );

    const searchInput = el.querySelector('#product-search') as HTMLInputElement;
    searchInput.value = 'Grain';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelectorAll('tr.product-row').length).toBe(1);

    const catFilter = el.querySelector('#product-category-filter') as HTMLSelectElement;
    catFilter.value = ACTIVE_CAT_1.id;
    catFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(el.querySelectorAll('tr.product-row').length).toBe(1);

    const archivedPill = Array.from(el.querySelectorAll('.filter-pill')).find(
      (btn) => btn.textContent?.trim() === 'Archived',
    ) as HTMLButtonElement;
    archivedPill.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.product-row').length).toBe(0);
    expect(el.querySelector('app-empty-state')?.textContent).toContain('No matching products');

    const resetBtn = el.querySelector('app-empty-state app-button button') as HTMLButtonElement;
    resetBtn.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('tr.product-row').length).toBe(3);
  });

  it('should confirm archiving/publishing status transitions and handle API/load errors', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    const productService = TestBed.inject(ProductService);

    vi.spyOn(productService, 'getProducts')
      .mockReturnValueOnce(throwError(() => new Error('Simulated products load error.')))
      .mockReturnValueOnce(
        of([
          {
            id: 'prod-1',
            name: 'Refined Grain Export Lot',
            categoryId: ACTIVE_CAT_1.id,
            categoryName: ACTIVE_CAT_1.name,
            shortDescription: 'Export grain.',
            detailedDescription: 'Detailed grain export description.',
            status: 'published',
            updatedAt: '2026-12-28',
          },
        ]),
      );

    fixture.detectChanges();

    const failedCatReq = httpMock.expectOne(ACTIVE_CATEGORIES_URL);
    failedCatReq.error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(el.textContent).toContain('Active categories could not be loaded');
    expect(el.querySelector('.error-state')?.textContent).toContain('Simulated products load error.');

    const retryCatBtn = Array.from(el.querySelectorAll('.banner-dismiss')).find((b) =>
      b.textContent?.includes('Retry Categories'),
    ) as HTMLButtonElement;
    retryCatBtn.click();
    flushActiveCategories();

    const retryProductsBtn = el.querySelector('.error-state app-button button') as HTMLButtonElement;
    retryProductsBtn.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.product-row').length).toBe(1);

    const archiveBtn = el.querySelector(
      'button[aria-label="Archive Refined Grain Export Lot"]',
    ) as HTMLButtonElement;
    archiveBtn.click();
    fixture.detectChanges();

    const confirmBtn = Array.from(el.querySelectorAll('[role="alertdialog"] button')).find((b) =>
      b.textContent?.includes('Confirm Archive'),
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain('Archived');
  });
});
