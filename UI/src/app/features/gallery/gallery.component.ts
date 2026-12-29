import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicProductService } from '../../services/public-product.service';

export interface GalleryImageItem {
  readonly fileId: string;
  readonly url: string;
  readonly productName: string;
  readonly productSlug: string;
  readonly categoryName: string;
}

@Component({
  selector: 'app-gallery',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-hero section--dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span><span>Gallery</span>
        </nav>
        <span class="text-label text-accent">Approved Public Visuals</span>
        <h1 class="text-h1 page-hero__title">Gallery</h1>
        <p class="text-body-lg page-hero__lead">
          Responsive view of approved public images published with our active commodity catalogue.
        </p>
      </div>
    </section>

    <section class="page-band">
      <div class="container">
        @if (loading()) {
          <div class="state-box" role="status">Loading gallery images…</div>
        } @else if (errorMessage()) {
          <div class="state-box state-box--error" role="alert">
            <p>{{ errorMessage() }}</p>
            <button type="button" class="btn btn--secondary" (click)="loadGallery()">Retry</button>
          </div>
        } @else if (visibleImages().length === 0) {
          <div class="state-box">
            <h2 class="text-h4 state-title">No gallery images available yet</h2>
            <p class="text-body-sm">
              Approved product imagery will appear here automatically once published products have
              public images uploaded.
            </p>
            <a class="btn btn--bronze-outline" routerLink="/products">Browse Products</a>
          </div>
        } @else {
          <div class="gallery-grid">
            @for (item of visibleImages(); track item.fileId) {
              <figure class="gallery-card">
                <a class="gallery-card__media" [routerLink]="['/products', item.productSlug]">
                  <img
                    [src]="item.url"
                    [alt]="item.productName"
                    loading="lazy"
                    (error)="markBroken(item.fileId)"
                  />
                </a>
                <figcaption class="gallery-card__caption">
                  <span class="text-caption text-muted">{{ item.categoryName }}</span>
                  <a class="gallery-card__title" [routerLink]="['/products', item.productSlug]">
                    {{ item.productName }}
                  </a>
                </figcaption>
              </figure>
            }
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .page-hero { background: var(--color-midnight); color: var(--color-white); padding-block: var(--space-12); }
    .breadcrumb { display: flex; gap: var(--space-2); font-size: 0.875rem; color: rgba(255,255,255,0.68); margin-bottom: var(--space-4); }
    .breadcrumb a { color: rgba(255,255,255,0.82); text-decoration: none; }
    .page-hero__title { color: var(--color-white); margin: var(--space-2) 0 var(--space-4); }
    .page-hero__lead { color: rgba(255,255,255,0.82); max-width: 44rem; }
    .page-band { padding-block: var(--space-12); background: var(--color-bg-main); }
    .gallery-grid { display: grid; gap: var(--space-6); grid-template-columns: repeat(1, minmax(0, 1fr)); }
    .gallery-card { margin: 0; background: var(--color-white); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); overflow: hidden; box-shadow: var(--shadow-subtle); }
    .gallery-card__media { display: block; aspect-ratio: 4 / 3; background: var(--color-ocean-navy); overflow: hidden; }
    .gallery-card__media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .gallery-card__caption { padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-1); }
    .gallery-card__title { color: var(--color-ocean-navy); font-weight: 600; text-decoration: none; }
    .gallery-card__title:hover { color: var(--color-bronze); }
    .state-box { background: var(--color-white); border: 1px dashed var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-10); text-align: center; color: var(--color-text-secondary); display: flex; flex-direction: column; align-items: center; gap: var(--space-4); }
    .state-box--error { border-color: var(--color-error, #b42318); color: var(--color-error, #b42318); }
    .state-title { color: var(--color-ocean-navy); }
    @media (min-width: 640px) { .gallery-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (min-width: 1024px) { .gallery-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryComponent implements OnInit {
  private readonly productService = inject(PublicProductService);

  protected readonly images = signal<readonly GalleryImageItem[]>([]);
  protected readonly brokenIds = signal<ReadonlySet<string>>(new Set());
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');

  protected readonly visibleImages = computed(() => {
    const broken = this.brokenIds();
    return this.images().filter((item) => !broken.has(item.fileId));
  });

  ngOnInit(): void {
    this.loadGallery();
  }

  protected loadGallery(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.brokenIds.set(new Set());

    this.productService.getProducts({ page: 1, limit: 50 }).subscribe({
      next: (res) => {
        const collected: GalleryImageItem[] = [];
        for (const product of res.products) {
          for (const img of product.images) {
            collected.push({
              fileId: img.fileId,
              url: this.productService.getPublicMediaUrl(product.slug, 'images', img.fileId),
              productName: product.name,
              productSlug: product.slug,
              categoryName: product.categoryName,
            });
          }
        }
        this.images.set(collected);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(this.productService.extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected markBroken(fileId: string): void {
    const next = new Set(this.brokenIds());
    next.add(fileId);
    this.brokenIds.set(next);
  }
}
