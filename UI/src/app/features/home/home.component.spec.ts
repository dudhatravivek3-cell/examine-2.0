import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { environment } from '../../../environments/environment';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should render hero headline, CTAs, visitor journeys, live products, and deferred 3D fallback', async () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiBaseUrl}/products` &&
        r.params.get('page') === '1' &&
        r.params.get('limit') === '3',
    );
    req.flush({
      success: true,
      data: {
        products: [
          {
            id: 'p1',
            name: 'Bold Groundnuts',
            slug: 'bold-groundnuts',
            categoryId: 'c1',
            categoryName: 'Groundnuts',
            shortDescription: 'Export-grade groundnuts.',
            detailedDescription: 'Detailed description.',
            specifications: [],
            images: [{ fileId: 'img-1', originalName: 'gn.png', mimeType: 'image/png', size: 1200, category: 'images' }],
            documents: [],
            availabilityStatus: 'available',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
      meta: { page: 1, limit: 3, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')?.textContent?.trim()).toBe(
      'Connecting Markets. Moving Opportunities.',
    );
    expect(el.querySelector('.hero-description')?.textContent?.trim().length).toBeGreaterThan(0);

    const links = Array.from(el.querySelectorAll('.hero-actions a')) as HTMLAnchorElement[];
    expect(links.length).toBe(2);
    expect(links[0].textContent?.trim()).toBe('Explore Our Services');
    expect(links[0].getAttribute('href')).toBe('/services');
    expect(links[1].textContent?.trim()).toBe('Explore Products');
    expect(links[1].getAttribute('href')).toBe('/products');

    expect(el.textContent).toContain('For Indian Sellers');
    expect(el.textContent).toContain('For International Buyers');
    expect(el.textContent).toContain('Bold Groundnuts');
    expect(el.textContent).toContain('Available');
    expect(el.querySelector('a[href="/infrastructure"]')).toBeTruthy();
    expect(el.querySelector('a[href="/global-network"]')).toBeTruthy();
    expect(el.querySelector('a[href="/gallery"]')).toBeTruthy();

    expect(el.querySelector('.scroll-indicator')).toBeTruthy();
    expect(el.querySelector('.hero-backdrop-placeholder')).toBeTruthy();

    const deferBlocks = await fixture.getDeferBlocks();
    expect(deferBlocks.length).toBe(1);
    await deferBlocks[0].render(DeferBlockState.Complete);
    fixture.detectChanges();

    expect(el.querySelector('app-maritime-scene .static-fallback')).toBeTruthy();
  });
});
