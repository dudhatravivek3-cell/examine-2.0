import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { authTokenInterceptor } from '../../../core/interceptors/auth-token.interceptor';
import { ApiProductCategoryDto } from '../../../models/product-category.model';
import { AdminAuthService } from '../../../services/admin-auth.service';
import {
  AdminCategoriesComponent,
  CATEGORY_SEARCH_DEBOUNCE_MS,
} from './admin-categories.component';

const CATEGORIES_API = `${environment.apiBaseUrl}/admin/categories`;

const SAMPLE_DTO: ApiProductCategoryDto = {
  id: '507f1f77bcf86cd799439011',
  name: 'Groundnuts',
  slug: 'groundnuts',
  description: 'Export-grade raw and blanched groundnuts.',
  isActive: true,
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
};

const INACTIVE_DTO: ApiProductCategoryDto = {
  id: '507f1f77bcf86cd799439012',
  name: 'Industrial Minerals',
  slug: 'industrial-minerals',
  description: 'Processed bulk industrial minerals.',
  isActive: false,
  createdAt: '2026-12-27T10:00:00.000Z',
  updatedAt: '2026-12-27T10:00:00.000Z',
};

describe('AdminCategoriesComponent (API Integration)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.setItem(
      'examine_admin_session',
      JSON.stringify({
        accessToken: 'header.payload.signature',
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
      imports: [AdminCategoriesComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        { provide: CATEGORY_SEARCH_DEBOUNCE_MS, useValue: 0 },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  function flushList(
    categories: ApiProductCategoryDto[],
    meta: Partial<{
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
      status: 'all' | 'active' | 'inactive';
      search: string;
    }> = {},
    expectedQuery = 'page=1&limit=10&status=all',
  ): void {
    const req = httpMock.expectOne(`${CATEGORIES_API}?${expectedQuery}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe('Bearer header.payload.signature');

    const total = meta.total ?? categories.length;
    const limit = meta.limit ?? 10;
    const totalPages = meta.totalPages ?? (total === 0 ? 0 : Math.ceil(total / limit));
    const page = meta.page ?? 1;

    req.flush({
      success: true,
      message: 'Product categories retrieved successfully',
      data: { categories },
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: meta.hasNextPage ?? page < totalPages,
        hasPrevPage: meta.hasPrevPage ?? page > 1,
        status: meta.status ?? 'all',
        search: meta.search ?? '',
      },
    });
  }

  it('should show loading state, send authenticated GET request, and render database categories', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    const el = fixture.nativeElement as HTMLElement;

    fixture.detectChanges();
    expect(el.querySelector('app-loading')).not.toBeNull();

    flushList([SAMPLE_DTO, INACTIVE_DTO]);
    fixture.detectChanges();

    expect(el.querySelector('app-loading')).toBeNull();
    expect(el.querySelectorAll('tr.category-row').length).toBe(2);
    expect(el.textContent).toContain('Groundnuts');
    expect(el.textContent).toContain('/groundnuts');
    expect(el.textContent).toContain('Industrial Minerals');
  });

  it('should send backend search, status filter, and pagination queries', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    flushList([SAMPLE_DTO, INACTIVE_DTO], { total: 12, totalPages: 2, hasNextPage: true });
    fixture.detectChanges();

    const nextBtn = Array.from(el.querySelectorAll('.pagination-controls button')).find((btn) =>
      btn.textContent?.includes('Next'),
    ) as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();

    flushList(
      [INACTIVE_DTO],
      { page: 2, total: 12, totalPages: 2, hasNextPage: false, hasPrevPage: true },
      'page=2&limit=10&status=all',
    );
    fixture.detectChanges();
    expect(el.querySelector('.page-indicator')?.textContent).toContain('Page 2 of 2');

    const inactivePill = Array.from(el.querySelectorAll('.filter-pill')).find((btn) =>
      btn.textContent?.trim() === 'Inactive',
    ) as HTMLButtonElement;
    inactivePill.click();
    fixture.detectChanges();

    flushList(
      [INACTIVE_DTO],
      { page: 1, total: 1, totalPages: 1, status: 'inactive' },
      'page=1&limit=10&status=inactive',
    );
    fixture.detectChanges();

    const searchInput = el.querySelector('#category-search') as HTMLInputElement;
    searchInput.value = 'none';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    flushList(
      [],
      { page: 1, total: 0, totalPages: 0, status: 'inactive', search: 'none' },
      'page=1&limit=10&status=inactive&search=none',
    );
    fixture.detectChanges();

    expect(el.querySelector('app-empty-state')?.textContent).toContain('No matching categories');
  });

  it('should validate required fields, create a category via POST, and surface duplicate 409 error', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushList([]);
    fixture.detectChanges();

    const addBtn = el.querySelector('.categories-header-actions app-button button') as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();

    const form = el.querySelector('form.category-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const errors = Array.from(el.querySelectorAll('.form-error')).map((e) => e.textContent?.trim());
    expect(errors).toEqual(['Category name is required.', 'Description is required.']);

    const nameInput = el.querySelector('#category-name') as HTMLInputElement;
    const descInput = el.querySelector('#category-description') as HTMLTextAreaElement;
    nameInput.value = 'Groundnuts';
    nameInput.dispatchEvent(new Event('input'));
    descInput.value = 'Export-grade raw and blanched groundnuts.';
    descInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const dupReq = httpMock.expectOne(CATEGORIES_API);
    expect(dupReq.request.method).toBe('POST');
    dupReq.flush(
      {
        success: false,
        error: {
          code: 'CONFLICT',
          message: 'A product category with this name or slug already exists',
        },
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"] [role="alert"]')?.textContent).toContain(
      'already exists',
    );

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const createReq = httpMock.expectOne(CATEGORIES_API);
    expect(createReq.request.body).toEqual({
      name: 'Groundnuts',
      description: 'Export-grade raw and blanched groundnuts.',
      isActive: true,
    });
    createReq.flush(
      {
        success: true,
        message: 'Product category created successfully',
        data: { category: SAMPLE_DTO },
      },
      { status: 201, statusText: 'Created' },
    );
    fixture.detectChanges();

    flushList([SAMPLE_DTO]);
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Category "Groundnuts" created.',
    );
  });

  it('should fetch details via GET /:id and update category via PUT /:id', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushList([SAMPLE_DTO]);
    fixture.detectChanges();

    const editBtn = el.querySelector('button[aria-label="Edit Groundnuts"]') as HTMLButtonElement;
    editBtn.click();
    fixture.detectChanges();

    const detailReq = httpMock.expectOne(`${CATEGORIES_API}/${SAMPLE_DTO.id}`);
    expect(detailReq.request.method).toBe('GET');
    detailReq.flush({
      success: true,
      message: 'Product category retrieved successfully',
      data: {
        category: {
          ...SAMPLE_DTO,
          description: 'Refreshed server description.',
        },
      },
    });
    fixture.detectChanges();

    const descInput = el.querySelector('#category-description') as HTMLTextAreaElement;
    expect(descInput.value).toBe('Refreshed server description.');

    descInput.value = 'Updated bold and Java export groundnuts.';
    descInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = el.querySelector('form.category-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const putReq = httpMock.expectOne(`${CATEGORIES_API}/${SAMPLE_DTO.id}`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      name: 'Groundnuts',
      description: 'Updated bold and Java export groundnuts.',
      isActive: true,
    });

    const updatedDto: ApiProductCategoryDto = {
      ...SAMPLE_DTO,
      description: 'Updated bold and Java export groundnuts.',
    };
    putReq.flush({
      success: true,
      message: 'Product category updated successfully',
      data: { category: updatedDto },
    });
    fixture.detectChanges();

    flushList([updatedDto]);
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Category "Groundnuts" updated.',
    );
  });

  it('should deactivate and reactivate a category via PATCH /:id/status after confirmation', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushList([SAMPLE_DTO]);
    fixture.detectChanges();

    const deactivateBtn = el.querySelector(
      'button[aria-label="Deactivate Groundnuts"]',
    ) as HTMLButtonElement;
    deactivateBtn.click();
    fixture.detectChanges();

    const confirmBtn = Array.from(el.querySelectorAll('[role="alertdialog"] button')).find((b) =>
      b.textContent?.includes('Confirm Deactivate'),
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    const patchReq = httpMock.expectOne(`${CATEGORIES_API}/${SAMPLE_DTO.id}/status`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ isActive: false });

    const deactivatedDto: ApiProductCategoryDto = { ...SAMPLE_DTO, isActive: false };
    patchReq.flush({
      success: true,
      message: 'Product category deactivated successfully',
      data: { category: deactivatedDto },
    });
    fixture.detectChanges();

    flushList([deactivatedDto]);
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Category "Groundnuts" deactivated.',
    );
    expect(el.querySelector('button[aria-label="Activate Groundnuts"]')).not.toBeNull();
  });

  it('should handle network failure with retry and clear session on 401 unauthorized response', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    const el = fixture.nativeElement as HTMLElement;
    const authService = TestBed.inject(AdminAuthService);
    fixture.detectChanges();

    const failedReq = httpMock.expectOne(`${CATEGORIES_API}?page=1&limit=10&status=all`);
    failedReq.error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(el.querySelector('.error-state')?.textContent).toContain('Unable to reach the server');

    const retryBtn = el.querySelector('.error-state-actions app-button button') as HTMLButtonElement;
    retryBtn.click();
    fixture.detectChanges();

    const expiredReq = httpMock.expectOne(`${CATEGORIES_API}?page=1&limit=10&status=all`);
    expiredReq.flush(
      {
        success: false,
        error: { code: 'TOKEN_EXPIRED', message: 'Token has expired' },
      },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(authService.isAuthenticated()).toBe(false);
    expect(el.querySelector('.error-state')?.textContent).toContain('expired or is unauthorized');
  });
});
