import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ServicesComponent } from './services.component';

const EXPORT_INQUIRIES_API = `${environment.apiBaseUrl}/export-inquiries`;

describe('ServicesComponent (Export & Logistics)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServicesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      httpMock.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  it('should render assistance sections, validate required fields, and submit shipment inquiry', () => {
    const fixture = TestBed.createComponent(ServicesComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    expect(el.textContent).toContain('Export Documentation Coordination');
    expect(el.textContent).toContain('How Assistance Works');

    const form = el.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.form-error').length).toBeGreaterThanOrEqual(6);

    const setVal = (selector: string, val: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = val;
      input.dispatchEvent(new Event('input'));
    };

    setVal('#shp-contact', 'Rohan Patel');
    setVal('#shp-company', 'Patel Exports');
    setVal('#shp-email', 'rohan@example.com');
    setVal('#shp-phone', '+91 98250 12345');
    setVal('#shp-product', 'Groundnuts');
    setVal('#shp-origin', 'Mundra Port');
    setVal('#shp-destination', 'Rotterdam');
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpMock.expectOne(EXPORT_INQUIRIES_API);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.productName).toBe('Groundnuts');
    req.flush(
      {
        success: true,
        message: 'Received',
        data: {
          inquiry: {
            referenceCode: 'SHP-20261228-ABC123',
            productName: 'Groundnuts',
            createdAt: '2026-12-28T12:00:00.000Z',
          },
        },
      },
      { status: 201, statusText: 'Created' },
    );
    fixture.detectChanges();

    expect(el.querySelector('.success-box')?.textContent).toContain('SHP-20261228-ABC123');
  });
});
