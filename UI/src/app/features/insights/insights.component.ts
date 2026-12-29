import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  ContentItem,
  ContentPaginationMeta,
  ContentType,
  ContentTypeFilter,
} from '../../models/content.model';
import { PublicCategory } from '../../models/public-product.model';
import { ContentService } from '../../services/content.service';
import { PublicProductService } from '../../services/public-product.service';
import { BadgeComponent } from '../../shared/components/badge/badge.component';

@Component({
  selector: 'app-insights',
  standalone: true,
  imports: [RouterLink, BadgeComponent],
  template: `
    <section class="page-hero section--dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span><span>Knowledge Centre</span>
        </nav>
        <span class="text-label text-accent">Knowledge Centre &amp; Insights</span>
        <h1 class="text-h1 page-hero__title">Trade Guides, Commodity Insights &amp; FAQs</h1>
        <p class="text-body-lg page-hero__lead">
          Educational articles, export readiness guidance, commodity references, and frequently
          asked questions.
        </p>
        <div class="hero-links">
          <a class="btn btn--bronze-outline btn--sm" routerLink="/blog">View Blog Articles</a>
          <a class="btn btn--secondary btn--sm" routerLink="/products">Browse Products</a>
        </div>
      </div>
    </section>

    <section class="page-band">
      <div class="container col-stack">
        <div class="toolbar">
          <input
            type="search"
            class="form-control"
            placeholder="Search articles..."
            aria-label="Search knowledge articles"
            [value]="searchQuery()"
            (input)="onSearch($event)"
          />
          <select class="form-control" aria-label="Filter by type" [value]="typeFilter()" (change)="onTypeChange($event)">
            <option value="all">All Articles</option>
            <option value="knowledge">Knowledge Centre</option>
            <option value="commodity_guide">Commodity Guides</option>
            <option value="blog">Blog Articles</option>
          </select>
          <select class="form-control" aria-label="Filter by commodity category" [value]="categoryFilter()" (change)="onCategoryChange($event)">
            <option value="all">All Categories</option>
            @for (cat of categories(); track cat.id) {
              <option [value]="cat.id">{{ cat.name }}</option>
            }
          </select>
        </div>

        @if (loading()) {
          <div class="state-box" role="status">Loading articles…</div>
        } @else if (loadError()) {
          <div class="state-box state-box--error" role="alert">
            <p>{{ loadError() }}</p>
            <button type="button" class="btn btn--secondary btn--sm" (click)="loadArticles()">Retry</button>
          </div>
        } @else if (articles().length === 0) {
          <div class="state-box">
            <p>No published articles match your current filter.</p>
          </div>
        } @else {
          <div class="grid-3">
            @for (article of articles(); track article.id) {
              <article class="info-card info-card--accent">
                @if (article.featuredImage; as img) {
                  <a class="card-media" [routerLink]="['/insights', article.slug]">
                    <img [src]="imageUrl(article.slug, img.fileId)" [alt]="img.alt || article.title" loading="lazy" />
                  </a>
                }
                <div class="card-body">
                  <div class="card-meta">
                    <app-badge variant="bronze">{{ typeLabel(article.contentType) }}</app-badge>
                    @if (article.categoryName) {
                      <span class="text-caption text-muted">{{ article.categoryName }}</span>
                    }
                  </div>
                  <h2 class="text-h4 info-card__title">
                    <a [routerLink]="['/insights', article.slug]">{{ article.title }}</a>
                  </h2>
                  <p class="text-body-sm info-card__desc">{{ article.excerpt }}</p>
                  <a class="card-link" [routerLink]="['/insights', article.slug]">Read article →</a>
                </div>
              </article>
            }
          </div>

          @if (totalPages() > 1) {
            <div class="pager">
              <button type="button" class="btn btn--secondary btn--sm" [disabled]="!meta().hasPrevPage" (click)="goToPage(page() - 1)">Previous</button>
              <span class="text-caption text-muted">Page {{ page() }} of {{ totalPages() }}</span>
              <button type="button" class="btn btn--secondary btn--sm" [disabled]="!meta().hasNextPage" (click)="goToPage(page() + 1)">Next</button>
            </div>
          }
        }
      </div>
    </section>

    <section class="page-band page-band--surface">
      <div class="container col-stack">
        <div>
          <span class="text-label text-accent">Common Questions</span>
          <h2 class="text-h2 faq-heading">Frequently Asked Questions</h2>
        </div>
        @if (faqs().length === 0) {
          <p class="text-body-sm text-muted">No FAQs are currently published.</p>
        } @else {
          <div class="faq-list">
            @for (faq of faqs(); track faq.id) {
              <div class="faq-item">
                <button
                  type="button"
                  class="faq-question"
                  [attr.aria-expanded]="openFaqId() === faq.id"
                  (click)="toggleFaq(faq.id)"
                >
                  <span>{{ faq.title }}</span>
                  <span aria-hidden="true">{{ openFaqId() === faq.id ? '−' : '+' }}</span>
                </button>
                @if (openFaqId() === faq.id) {
                  <div class="faq-answer" [innerHTML]="faq.body"></div>
                }
              </div>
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
    .hero-links { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-6); }
    .page-band { padding-block: var(--space-12); background: var(--color-bg-main); }
    .page-band--surface { background: var(--color-white); border-top: 1px solid var(--color-border-subtle); }
    .col-stack { display: flex; flex-direction: column; gap: var(--space-6); }
    .toolbar { display: grid; gap: var(--space-3); }
    .grid-3 { display: grid; gap: var(--space-6); }
    .info-card { background: var(--color-white); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); overflow: hidden; box-shadow: var(--shadow-subtle); display: flex; flex-direction: column; }
    .info-card--accent { border-top: 3px solid var(--color-bronze); }
    .card-media { display: block; aspect-ratio: 16 / 9; background: var(--color-ocean-navy); overflow: hidden; }
    .card-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .card-body { padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); flex: 1; }
    .card-meta { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
    .info-card__title { color: var(--color-ocean-navy); }
    .info-card__title a { color: inherit; text-decoration: none; }
    .info-card__title a:hover { color: var(--color-bronze); }
    .info-card__desc { color: var(--color-text-secondary); flex: 1; }
    .card-link { color: var(--color-ocean-navy); font-weight: 600; font-size: 0.875rem; text-decoration: none; }
    .card-link:hover { color: var(--color-bronze); }
    .state-box { background: var(--color-white); border: 1px dashed var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-8); text-align: center; color: var(--color-text-secondary); }
    .state-box--error { border-color: var(--color-error, #b42318); color: var(--color-error, #b42318); }
    .pager { display: flex; justify-content: center; align-items: center; gap: var(--space-4); }
    .faq-heading { color: var(--color-ocean-navy); margin-top: var(--space-2); }
    .faq-list { display: flex; flex-direction: column; gap: var(--space-3); max-width: 52rem; }
    .faq-item { border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); background: var(--color-bg-main); overflow: hidden; }
    .faq-question { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding: var(--space-4) var(--space-5); border: 0; background: transparent; text-align: left; font: 600 1rem var(--font-sans); color: var(--color-ocean-navy); cursor: pointer; }
    .faq-answer { padding: 0 var(--space-5) var(--space-5); color: var(--color-text-secondary); font-size: 0.9375rem; }
    @media (min-width: 768px) {
      .toolbar { grid-template-columns: 2fr 1fr 1fr; }
      .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InsightsComponent implements OnInit {
  private readonly contentService = inject(ContentService);
  private readonly productService = inject(PublicProductService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly articles = signal<readonly ContentItem[]>([]);
  protected readonly faqs = signal<readonly ContentItem[]>([]);
  protected readonly categories = signal<readonly PublicCategory[]>([]);
  protected readonly openFaqId = signal<string | null>(null);
  protected readonly meta = signal<ContentPaginationMeta>({
    page: 1, limit: 9, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false,
  });
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');

  protected readonly searchQuery = signal('');
  protected readonly typeFilter = signal<ContentTypeFilter>('all');
  protected readonly categoryFilter = signal('all');
  protected readonly page = signal(1);
  protected readonly totalPages = computed(() => this.meta().totalPages || 1);

  ngOnInit(): void {
    this.loadCategories();
    this.loadArticles();
    this.loadFaqs();
  }

  protected loadArticles(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.contentService
      .getPublicList({
        search: this.searchQuery(),
        contentType: this.typeFilter(),
        categoryId: this.categoryFilter(),
        page: this.page(),
        limit: 9,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.articles.set(res.items);
          this.meta.set(res.meta);
        },
        error: (err) => this.loadError.set(this.contentService.extractErrorMessage(err)),
      });
  }

  protected onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.loadArticles();
  }

  protected onTypeChange(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value as ContentTypeFilter);
    this.page.set(1);
    this.loadArticles();
  }

  protected onCategoryChange(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.loadArticles();
    this.loadFaqs();
  }

  protected goToPage(next: number): void {
    if (next < 1 || next > this.totalPages()) return;
    this.page.set(next);
    this.loadArticles();
  }

  protected toggleFaq(id: string): void {
    this.openFaqId.update((curr) => (curr === id ? null : id));
  }

  protected typeLabel(type: ContentType): string {
    return this.contentService.contentTypeLabel(type);
  }

  protected imageUrl(slug: string, fileId: string): string {
    return this.contentService.getPublicImageUrl(slug, fileId);
  }

  private loadFaqs(): void {
    this.contentService
      .getPublicFaqs(this.categoryFilter())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => this.faqs.set(items),
        error: () => this.faqs.set([]),
      });
  }

  private loadCategories(): void {
    this.productService
      .getCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cats) => this.categories.set(cats),
        error: () => {},
      });
  }
}
