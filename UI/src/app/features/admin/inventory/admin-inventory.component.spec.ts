import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { authTokenInterceptor } from '../../../core/interceptors/auth-token.interceptor';
import {
  ApiInventoryBatchDto,
  ProductInventorySummary,
} from '../../../models/inventory.model';
import {
  AdminInventoryComponent,
  INVENTORY_SEARCH_DEBOUNCE_MS,
} from './admin-inventory.component';

const BATCHES_API = `${environment.apiBaseUrl}/admin/inventory/batches`;
const SUMMARIES_API = `${environment.apiBaseUrl}/admin/inventory/products/summaries`;
const PRODUCTS_API = `${environment.apiBaseUrl}/admin/products?page=1&limit=100&status=all`;

const SAMPLE_PRODUCT = {
  id: '507f1f77bcf86cd799439101',
  name: 'Groundnuts',
  slug: 'groundnuts',
  categoryId: '507f1f77bcf86cd799439011',
  categoryName: 'Agricultural Commodities',
  shortDescription: 'Export-grade groundnuts.',
  detailedDescription: 'Detailed export groundnuts description.',
  status: 'published' as const,
  availableOnRequest: false,
  specifications: [],
  images: [],
  documents: [],
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
};

const SAMPLE_BATCH: ApiInventoryBatchDto = {
  id: '507f1f77bcf86cd799439201',
  productId: SAMPLE_PRODUCT.id,
  productName: SAMPLE_PRODUCT.name,
  batchNumber: 'GN-2026-001',
  initialPcs: 100,
  initialCarats: 500,
  availablePcs: 75,
  availableCarats: 375.5,
  entryDate: '2026-12-28T00:00:00.000Z',
  isActive: true,
  remarks: 'Export lot',
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
};

const SAMPLE_SUMMARY: ProductInventorySummary = {
  productId: SAMPLE_PRODUCT.id,
  productName: SAMPLE_PRODUCT.name,
  totalInitialPcs: 100,
  totalInitialCarats: 500,
  totalAvailablePcs: 75,
  totalAvailableCarats: 375.5,
  activeBatchCount: 1,
  inactiveBatchCount: 0,
};

describe('AdminInventoryComponent', () => {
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
      imports: [AdminInventoryComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        { provide: INVENTORY_SEARCH_DEBOUNCE_MS, useValue: 0 },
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

  function flushInitial(
    batches: ApiInventoryBatchDto[] = [SAMPLE_BATCH],
    summaries: ProductInventorySummary[] = [SAMPLE_SUMMARY],
  ): void {
    const batchReq = httpMock.expectOne(`${BATCHES_API}?page=1&limit=10&status=all`);
    batchReq.flush({
      success: true,
      message: 'OK',
      data: { batches },
      meta: {
        page: 1,
        limit: 10,
        total: batches.length,
        totalPages: batches.length > 0 ? 1 : 0,
        hasNextPage: false,
        hasPrevPage: false,
        status: 'all',
        productId: '',
        search: '',
      },
    });

    const prodReq = httpMock.expectOne(PRODUCTS_API);
    prodReq.flush({
      success: true,
      message: 'OK',
      data: { products: [SAMPLE_PRODUCT] },
    });

    const sumReq = httpMock.expectOne(SUMMARIES_API);
    sumReq.flush({
      success: true,
      message: 'OK',
      data: { summaries },
    });
  }

  it('should load batches, render summaries tab, and jump to product-filtered batches', () => {
    const fixture = TestBed.createComponent(AdminInventoryComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    flushInitial();
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.batch-row').length).toBe(1);
    expect(el.textContent).toContain('GN-2026-001');

    const summaryTab = Array.from(el.querySelectorAll('button[role="tab"]')).find((b) =>
      b.textContent?.includes('Product Summary'),
    ) as HTMLButtonElement;
    summaryTab.click();
    fixture.detectChanges();

    httpMock.expectOne(SUMMARIES_API).flush({
      success: true,
      message: 'OK',
      data: { summaries: [SAMPLE_SUMMARY] },
    });
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.summary-row').length).toBe(1);
    expect(el.textContent).toContain('100 / 500');
    expect(el.textContent).toContain('75 / 375.5');

    const viewBatchesBtn = Array.from(el.querySelectorAll('tr.summary-row button')).find((b) =>
      b.textContent?.includes('View Batches'),
    ) as HTMLButtonElement;
    viewBatchesBtn.click();
    fixture.detectChanges();

    const filteredReq = httpMock.expectOne(
      `${BATCHES_API}?page=1&limit=10&status=all&productId=${SAMPLE_PRODUCT.id}`,
    );
    filteredReq.flush({
      success: true,
      message: 'OK',
      data: { batches: [SAMPLE_BATCH] },
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
        status: 'all',
        productId: SAMPLE_PRODUCT.id,
        search: '',
      },
    });
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.batch-row').length).toBe(1);
  });

  it('should validate available <= initial quantities and create a batch via POST', () => {
    const fixture = TestBed.createComponent(AdminInventoryComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushInitial([]);
    fixture.detectChanges();

    (el.querySelector('.inventory-header app-button button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const productSelect = el.querySelector('#batch-product') as HTMLSelectElement;
    productSelect.value = SAMPLE_PRODUCT.id;
    productSelect.dispatchEvent(new Event('change'));
    (el.querySelector('#batch-number') as HTMLInputElement).value = 'GN-2026-002';
    el.querySelector('#batch-number')!.dispatchEvent(new Event('input'));
    (el.querySelector('#batch-initial-pcs') as HTMLInputElement).value = '10';
    el.querySelector('#batch-initial-pcs')!.dispatchEvent(new Event('input'));
    (el.querySelector('#batch-available-pcs') as HTMLInputElement).value = '20';
    el.querySelector('#batch-available-pcs')!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.textContent).toContain('Available PCS cannot exceed initial PCS.');

    (el.querySelector('#batch-available-pcs') as HTMLInputElement).value = '10';
    el.querySelector('#batch-available-pcs')!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const createReq = httpMock.expectOne(BATCHES_API);
    expect(createReq.request.method).toBe('POST');
    createReq.flush(
      { success: true, message: 'Created', data: { batch: SAMPLE_BATCH } },
      { status: 201, statusText: 'Created' },
    );
    fixture.detectChanges();

    httpMock.expectOne(`${BATCHES_API}?page=1&limit=10&status=all`).flush({
      success: true,
      message: 'OK',
      data: { batches: [SAMPLE_BATCH] },
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
        status: 'all',
        productId: '',
        search: '',
      },
    });
    httpMock.expectOne(SUMMARIES_API).flush({
      success: true,
      message: 'OK',
      data: { summaries: [SAMPLE_SUMMARY] },
    });
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain('created.');
  });

  it('should confirm and toggle batch status via PATCH /:id/status', () => {
    const fixture = TestBed.createComponent(AdminInventoryComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    flushInitial();
    fixture.detectChanges();

    (el.querySelector('button[aria-label="Deactivate GN-2026-001"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const confirmBtn = Array.from(el.querySelectorAll('[role="alertdialog"] button')).find((b) =>
      b.textContent?.includes('Confirm Deactivate'),
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    const patchReq = httpMock.expectOne(`${BATCHES_API}/${SAMPLE_BATCH.id}/status`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ isActive: false });
    patchReq.flush({
      success: true,
      message: 'OK',
      data: { batch: { ...SAMPLE_BATCH, isActive: false } },
    });
    fixture.detectChanges();

    httpMock.expectOne(`${BATCHES_API}?page=1&limit=10&status=all`).flush({
      success: true,
      message: 'OK',
      data: { batches: [{ ...SAMPLE_BATCH, isActive: false }] },
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
        status: 'all',
        productId: '',
        search: '',
      },
    });
    httpMock.expectOne(SUMMARIES_API).flush({
      success: true,
      message: 'OK',
      data: { summaries: [{ ...SAMPLE_SUMMARY, activeBatchCount: 0, inactiveBatchCount: 1 }] },
    });
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain('deactivated.');
  });
});
