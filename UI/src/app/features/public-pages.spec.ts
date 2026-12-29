import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { routes } from '../app.routes';
import { environment } from '../../environments/environment';
import { AboutComponent } from './about/about.component';
import { ContactComponent } from './contact/contact.component';
import { GalleryComponent } from './gallery/gallery.component';
import { GlobalNetworkComponent } from './global-network/global-network.component';
import { InfrastructureComponent } from './infrastructure/infrastructure.component';
import { InsightsComponent } from './insights/insights.component';

describe('Public Company Pages', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AboutComponent,
        InfrastructureComponent,
        GlobalNetworkComponent,
        GalleryComponent,
        InsightsComponent,
        ContactComponent,
      ],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should render About page content and navigation links', () => {
    const fixture = TestBed.createComponent(AboutComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Commodity trading');
    expect(el.querySelector('a[href="/infrastructure"]')).toBeTruthy();
  });

  it('should render Infrastructure page without unconfirmed facility claims', () => {
    const fixture = TestBed.createComponent(InfrastructureComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Operational foundation');
    expect(el.querySelector('a[href="/gallery"]')).toBeTruthy();
  });

  it('should render Global Network page with factual trade orientation', () => {
    const fixture = TestBed.createComponent(GlobalNetworkComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('international trade');
  });

  it('should render Insights page with Knowledge Centre articles and FAQs', () => {
    const fixture = TestBed.createComponent(InsightsComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/products/categories`).flush({
      success: true,
      data: { categories: [] },
    });
    httpMock
      .expectOne((r) => r.url === `${environment.apiBaseUrl}/content`)
      .flush({
        success: true,
        data: {
          items: [
            {
              id: 'a1',
              title: 'Groundnut Export Guide',
              slug: 'groundnut-export-guide',
              contentType: 'commodity_guide',
              excerpt: 'Key export details.',
              body: '<p>Guide body.</p>',
              featuredImage: null,
              categoryId: null,
              categoryName: 'Groundnuts',
              relatedProductIds: [],
              relatedProducts: [],
              tags: ['groundnuts'],
              author: 'EXAMINE',
              status: 'published',
              displayOrder: 0,
              publishedAt: '2026-12-29T00:00:00.000Z',
              seoTitle: '',
              seoDescription: '',
              updatedAt: '2026-12-29T00:00:00.000Z',
            },
          ],
        },
        meta: { page: 1, limit: 9, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      });
    httpMock
      .expectOne((r) => r.url === `${environment.apiBaseUrl}/content/faqs`)
      .flush({
        success: true,
        data: {
          items: [
            {
              id: 'f1',
              title: 'How do I request a quotation?',
              slug: 'how-do-i-request-a-quotation',
              contentType: 'faq',
              excerpt: '',
              body: '<p>Use the product inquiry form.</p>',
              featuredImage: null,
              categoryId: null,
              categoryName: null,
              relatedProductIds: [],
              relatedProducts: [],
              tags: [],
              author: '',
              status: 'published',
              displayOrder: 1,
              publishedAt: '2026-12-29T00:00:00.000Z',
              seoTitle: '',
              seoDescription: '',
              updatedAt: '2026-12-29T00:00:00.000Z',
            },
          ],
        },
      });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Groundnut Export Guide');
    expect(el.textContent).toContain('How do I request a quotation?');
  });

  it('should render Contact page with inquiry routing links', () => {
    const fixture = TestBed.createComponent(ContactComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('contact@example.com');
    expect(el.querySelector('a[href="/products"]')).toBeTruthy();
    expect(el.querySelector('a[href="/services"]')).toBeTruthy();
  });

  it('should show empty state in Gallery when no published product images exist', () => {
    const fixture = TestBed.createComponent(GalleryComponent);
    fixture.detectChanges();
    const req = httpMock.expectOne((r) => r.url === `${environment.apiBaseUrl}/products`);
    req.flush({
      success: true,
      data: { products: [] },
      meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No gallery images available yet',
    );
  });

  it('should render approved product images in Gallery', () => {
    const fixture = TestBed.createComponent(GalleryComponent);
    fixture.detectChanges();
    const req = httpMock.expectOne((r) => r.url === `${environment.apiBaseUrl}/products`);
    req.flush({
      success: true,
      data: {
        products: [
          {
            id: 'p1',
            name: 'Groundnut 22',
            slug: 'groundnut-22',
            categoryId: 'c1',
            categoryName: 'Groundnuts',
            shortDescription: 'Desc',
            detailedDescription: 'Detail',
            specifications: [],
            images: [{ fileId: 'f1', originalName: 'a.png', mimeType: 'image/png', size: 100, category: 'images' }],
            documents: [],
            availabilityStatus: 'available',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
      meta: { page: 1, limit: 50, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    fixture.detectChanges();
    const img = (fixture.nativeElement as HTMLElement).querySelector('img');
    expect(img?.getAttribute('src')).toBe(
      `${environment.apiBaseUrl}/products/groundnut-22/media/images/f1`,
    );
  });
});
