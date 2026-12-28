import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { authTokenInterceptor } from '../../../core/interceptors/auth-token.interceptor';
import { AdminShipmentInquiry } from '../../../models/shipment-inquiry.model';
import {
  AdminExportInquiriesComponent,
  SHIPMENT_INQUIRY_DEBOUNCE_MS,
} from './admin-export-inquiries.component';

const ADMIN_SHP_API = `${environment.apiBaseUrl}/admin/export-inquiries`;

const SAMPLE_SHP: AdminShipmentInquiry = {
  id: '507f1f77bcf86cd799439401',
  referenceCode: 'SHP-20261228-XYZ789',
  contactName: 'Rohan Patel',
  companyName: 'Patel Exports',
  email: 'rohan@example.com',
  phone: '+91 98250 12345',
  country: 'India',
  productName: 'Groundnuts',
  quantity: 40,
  unit: 'MT',
  origin: 'Mundra Port',
  destination: 'Rotterdam',
  expectedShipmentDate: '2027-01-20',
  requiredServices: ['Export Documentation Coordination'],
  additionalRequirements: 'Buyer confirmed.',
  status: 'new',
  internalRemarks: '',
  createdAt: '2026-12-28T12:00:00.000Z',
  updatedAt: '2026-12-28T12:00:00.000Z',
};

describe('AdminExportInquiriesComponent', () => {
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
      imports: [AdminExportInquiriesComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        { provide: SHIPMENT_INQUIRY_DEBOUNCE_MS, useValue: 0 },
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

  it('should list shipment inquiries, open detail modal, and save status and internal remarks', () => {
    const fixture = TestBed.createComponent(AdminExportInquiriesComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    httpMock.expectOne(`${ADMIN_SHP_API}?page=1&limit=10&status=all`).flush({
      success: true,
      message: 'OK',
      data: { inquiries: [SAMPLE_SHP] },
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
        status: 'all',
        country: '',
        search: '',
      },
    });
    fixture.detectChanges();

    expect(el.textContent).toContain('SHP-20261228-XYZ789');

    (el.querySelector('tr.shp-row button') as HTMLButtonElement).click();
    fixture.detectChanges();

    httpMock.expectOne(`${ADMIN_SHP_API}/${SAMPLE_SHP.id}`).flush({
      success: true,
      message: 'OK',
      data: { inquiry: SAMPLE_SHP },
    });
    fixture.detectChanges();

    const statusSelect = el.querySelector('#edit-shp-status') as HTMLSelectElement;
    statusSelect.value = 'reviewing';
    statusSelect.dispatchEvent(new Event('change'));
    const remarksArea = el.querySelector('#edit-shp-remarks') as HTMLTextAreaElement;
    remarksArea.value = 'Contacted seller for packing list.';
    remarksArea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saveBtn = Array.from(el.querySelectorAll('[role="dialog"] button')).find((b) =>
      b.textContent?.includes('Save Updates'),
    ) as HTMLButtonElement;
    saveBtn.click();
    fixture.detectChanges();

    const patchReq = httpMock.expectOne(`${ADMIN_SHP_API}/${SAMPLE_SHP.id}`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({
      status: 'reviewing',
      internalRemarks: 'Contacted seller for packing list.',
    });
    patchReq.flush({
      success: true,
      message: 'OK',
      data: {
        inquiry: {
          ...SAMPLE_SHP,
          status: 'reviewing',
          internalRemarks: 'Contacted seller for packing list.',
        },
      },
    });
    fixture.detectChanges();

    httpMock.expectOne(`${ADMIN_SHP_API}?page=1&limit=10&status=all`).flush({
      success: true,
      message: 'OK',
      data: { inquiries: [{ ...SAMPLE_SHP, status: 'reviewing' }] },
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
        status: 'all',
        country: '',
        search: '',
      },
    });
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain('reviewing');
  });
});
