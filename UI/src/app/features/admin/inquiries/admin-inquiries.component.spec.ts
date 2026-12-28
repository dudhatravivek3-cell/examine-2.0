import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { authTokenInterceptor } from '../../../core/interceptors/auth-token.interceptor';
import { AdminProductInquiry } from '../../../models/public-product.model';
import { AdminInquiriesComponent, INQUIRY_SEARCH_DEBOUNCE_MS } from './admin-inquiries.component';

const INQUIRIES_API = `${environment.apiBaseUrl}/admin/inquiries`;

const SAMPLE_INQUIRY: AdminProductInquiry = {
  id: '507f1f77bcf86cd799439301',
  referenceCode: 'INQ-20261228-ABC123',
  productId: '507f1f77bcf86cd799439101',
  productName: 'Groundnuts',
  name: 'Alex Trader',
  company: 'Global Foods',
  email: 'alex@example.com',
  phone: '+44 20 7946 0958',
  country: 'United Kingdom',
  quantity: 25,
  unit: 'MT',
  message: 'Please send availability details.',
  status: 'new',
  createdAt: '2026-12-28T12:00:00.000Z',
  updatedAt: '2026-12-28T12:00:00.000Z',
};

describe('AdminInquiriesComponent', () => {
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
      imports: [AdminInquiriesComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        { provide: INQUIRY_SEARCH_DEBOUNCE_MS, useValue: 0 },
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

  it('should list inquiries, open detail modal, and update inquiry status', () => {
    const fixture = TestBed.createComponent(AdminInquiriesComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    httpMock.expectOne(`${INQUIRIES_API}?page=1&limit=10&status=all`).flush({
      success: true,
      message: 'OK',
      data: { inquiries: [SAMPLE_INQUIRY] },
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
    fixture.detectChanges();

    expect(el.textContent).toContain('INQ-20261228-ABC123');
    (el.querySelector('tr.inq-row button') as HTMLButtonElement).click();
    fixture.detectChanges();

    httpMock.expectOne(`${INQUIRIES_API}/${SAMPLE_INQUIRY.id}`).flush({
      success: true,
      message: 'OK',
      data: { inquiry: SAMPLE_INQUIRY },
    });
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('Global Foods');

    const reviewBtn = Array.from(el.querySelectorAll('[role="dialog"] button')).find((b) =>
      b.textContent?.includes('Mark Reviewed'),
    ) as HTMLButtonElement;
    reviewBtn.click();
    fixture.detectChanges();

    const patchReq = httpMock.expectOne(`${INQUIRIES_API}/${SAMPLE_INQUIRY.id}/status`);
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({
      success: true,
      message: 'OK',
      data: { inquiry: { ...SAMPLE_INQUIRY, status: 'reviewed' } },
    });
    fixture.detectChanges();

    httpMock.expectOne(`${INQUIRIES_API}?page=1&limit=10&status=all`).flush({
      success: true,
      message: 'OK',
      data: { inquiries: [{ ...SAMPLE_INQUIRY, status: 'reviewed' }] },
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
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain('Reviewed');
  });
});
