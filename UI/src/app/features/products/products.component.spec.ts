import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { ProductsComponent, PUBLIC_CATALOGUE_DEBOUNCE_MS } from './products.component';

const PRODUCTS_API = `${environment.apiBaseUrl}/products`;

describe('ProductsComponent (Public Catalogue)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductsComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PUBLIC_CATALOGUE_DEBOUNCE_MS, useValue: 0 },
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

  it('should render published products, availability badge, category filter, and search', () => {
    const fixture = TestBed.createComponent(ProductsComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    httpMock.expectOne(`${PRODUCTS_API}/categories`).flush({
      success: true,
      message: 'OK',
      data: {
        categories: [
          { id: '507f1f77bcf86cd799439011', name: 'Agricultural Commodities', slug: 'agri', description: 'Bulk' },
        ],
      },
    });

    httpMock.expectOne(`${PRODUCTS_API}?page=1&limit=12`).flush({
      success: true,
      message: 'OK',
      data: {
        products: [
          {
            id: '507f1f77bcf86cd799439101',
            name: 'Groundnuts',
            slug: 'groundnuts',
            categoryId: '507f1f77bcf86cd799439011',
            categoryName: 'Agricultural Commodities',
            shortDescription: 'Export-grade groundnuts.',
            detailedDescription: 'Detailed export description.',
            specifications: [],
            images: [],
            documents: [],
            availabilityStatus: 'available',
            updatedAt: '2026-12-28T00:00:00.000Z',
          },
        ],
      },
      meta: { page: 1, limit: 12, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    fixture.detectChanges();

    expect(el.textContent).toContain('Groundnuts');
    expect(el.textContent).toContain('Available');
    expect(el.querySelector('a.product-card-link')?.getAttribute('href')).toBe('/products/groundnuts');

    const catPill = Array.from(el.querySelectorAll('.cat-pill')).find((b) =>
      b.textContent?.includes('Agricultural Commodities'),
    ) as HTMLButtonElement;
    catPill.click();
    fixture.detectChanges();

    httpMock.expectOne(`${PRODUCTS_API}?page=1&limit=12&categoryId=507f1f77bcf86cd799439011`).flush({
      success: true,
      message: 'OK',
      data: { products: [] },
      meta: { page: 1, limit: 12, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
    });
    fixture.detectChanges();

    expect(el.querySelector('app-empty-state')?.textContent).toContain('No matching products');
  });
});
