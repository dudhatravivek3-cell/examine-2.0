import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { ProductDetailComponent } from './product-detail.component';

const PRODUCTS_API = `${environment.apiBaseUrl}/products`;
const INQUIRIES_API = `${environment.apiBaseUrl}/inquiries`;

describe('ProductDetailComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductDetailComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ slug: 'groundnuts' })),
          },
        },
      ],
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

  it('should render product specs, availability, validate inquiry form, and display receipt reference', () => {
    const fixture = TestBed.createComponent(ProductDetailComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    httpMock.expectOne(`${PRODUCTS_API}/groundnuts`).flush({
      success: true,
      message: 'OK',
      data: {
        product: {
          id: '507f1f77bcf86cd799439101',
          name: 'Groundnuts',
          slug: 'groundnuts',
          categoryId: '507f1f77bcf86cd799439011',
          categoryName: 'Agricultural Commodities',
          shortDescription: 'Export-grade groundnuts.',
          detailedDescription: 'Cleaned and graded groundnuts prepared for international export.',
          specifications: [
            {
              key: 'moisture',
              label: 'Moisture',
              fieldType: 'number',
              unit: '%',
              required: true,
              displayOrder: 1,
              options: [],
              value: 7.5,
            },
          ],
          images: [],
          documents: [
            {
              fileId: '22222222-2222-4222-8222-222222222222.pdf',
              category: 'documents',
              title: 'Spec Sheet',
              mimeType: 'application/pdf',
              sizeBytes: 2048,
              storedAt: '2026-12-28T00:00:00.000Z',
              displayOrder: 0,
            },
          ],
          availabilityStatus: 'available_on_request',
          updatedAt: '2026-12-28T00:00:00.000Z',
        },
      },
    });
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url === `${environment.apiBaseUrl}/content`)
      .flush({
        success: true,
        data: { items: [] },
        meta: { page: 1, limit: 5, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
      });
    fixture.detectChanges();

    expect(el.textContent).toContain('Available on Request');
    expect(el.textContent).toContain('Moisture');
    expect(el.textContent).toContain('7.5 %');
    expect(el.textContent).toContain('Spec Sheet');
    expect(el.textContent).toContain('PDF');

    const docLinks = Array.from(el.querySelectorAll('.doc-actions a')) as HTMLAnchorElement[];
    expect(docLinks.length).toBe(2);
    expect(docLinks[0].textContent?.trim()).toBe('View');
    expect(docLinks[0].getAttribute('href')).toBe(
      `${PRODUCTS_API}/groundnuts/media/documents/22222222-2222-4222-8222-222222222222.pdf`,
    );
    expect(docLinks[1].textContent?.trim()).toBe('Download');
    expect(docLinks[1].getAttribute('href')).toBe(
      `${PRODUCTS_API}/groundnuts/media/documents/22222222-2222-4222-8222-222222222222.pdf?download=1`,
    );

    const form = el.querySelector('form.inquiry-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.form-error').length).toBeGreaterThanOrEqual(4);

    (el.querySelector('#inq-name') as HTMLInputElement).value = 'Alex Trader';
    el.querySelector('#inq-name')!.dispatchEvent(new Event('input'));
    (el.querySelector('#inq-email') as HTMLInputElement).value = 'alex@example.com';
    el.querySelector('#inq-email')!.dispatchEvent(new Event('input'));
    (el.querySelector('#inq-phone') as HTMLInputElement).value = '+44 20 7946 0958';
    el.querySelector('#inq-phone')!.dispatchEvent(new Event('input'));
    (el.querySelector('#inq-country') as HTMLInputElement).value = 'United Kingdom';
    el.querySelector('#inq-country')!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postReq = httpMock.expectOne(INQUIRIES_API);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body.productId).toBe('507f1f77bcf86cd799439101');
    postReq.flush(
      {
        success: true,
        message: 'Submitted',
        data: {
          inquiry: {
            referenceCode: 'INQ-20261228-ABC123',
            productName: 'Groundnuts',
            createdAt: '2026-12-28T12:00:00.000Z',
          },
        },
      },
      { status: 201, statusText: 'Created' },
    );
    fixture.detectChanges();

    expect(el.querySelector('.inquiry-success')?.textContent).toContain('INQ-20261228-ABC123');
  });

  it('should show empty message when no public documents are available', () => {
    const fixture = TestBed.createComponent(ProductDetailComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    httpMock.expectOne(`${PRODUCTS_API}/groundnuts`).flush({
      success: true,
      message: 'OK',
      data: {
        product: {
          id: '507f1f77bcf86cd799439101',
          name: 'Groundnuts',
          slug: 'groundnuts',
          categoryId: '507f1f77bcf86cd799439011',
          categoryName: 'Agricultural Commodities',
          shortDescription: 'Export-grade groundnuts.',
          detailedDescription: 'Cleaned and graded groundnuts prepared for international export.',
          specifications: [],
          images: [],
          documents: [],
          availabilityStatus: 'available',
          updatedAt: '2026-12-28T00:00:00.000Z',
        },
      },
    });
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url === `${environment.apiBaseUrl}/content`)
      .flush({
        success: true,
        data: { items: [] },
        meta: { page: 1, limit: 5, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
      });
    fixture.detectChanges();

    expect(el.textContent).toContain('No public documents are available for this product');
  });
});
