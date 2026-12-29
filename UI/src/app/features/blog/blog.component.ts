import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ContentItem, ContentPaginationMeta } from '../../models/content.model';
import { ContentService } from '../../services/content.service';

@Component({
  selector: 'app-blog',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-hero section--dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span><span>Blog</span>
        </nav>
        <span class="text-label text-accent">EXAMINE Blog</span>
        <h1 class="text-h1 page-hero__title">News, Trade Perspectives &amp; Articles</h1>
        <p class="text-body-lg page-hero__lead">
          Published articles covering international trade, commodity markets, and export readiness.
        </p>
      </div>
    </section>

    <section class="page-band">
      <div class="container col-stack">
        <div class="toolbar">
          <input
            type="search"
            class="form-control"
            placeholder="Search blog articles..."
            aria-label="Search blog articles"
            [value]="searchQuery()"
            (input)="onSearch($event)"
          />
          <a class="btn btn--bronze-outline" routerLink="/insights">Open Knowledge Centre</a>
        </div>

        @if (loading()) {
          <div class="state-box" role="status">Loading blog articles…</div>
        } @else if (loadError()) {
          <div class="state-box state-box--error" role="alert">
            <p>{{ loadError() }}</p>
            <button type="button" class="btn btn--secondary btn--sm" (click)="loadPosts()">Retry</button>
          </div>
        } @else if (posts().length === 0) {
          <div class="state-box">No published blog articles found.</div>
        } @else {
          <div class="grid-3">
            @for (post of posts(); track post.id) {
              <article class="post-card">
                @if (post.featuredImage; as img) {
                  <a class="card-media" [routerLink]="['/blog', post.slug]">
                    <img [src]="imageUrl(post.slug, img.fileId)" [alt]="img.alt || post.title" loading="lazy" />
                  </a>
                }
                <div class="card-body">
                  <span class="text-caption text-muted">
                    {{ post.author || 'EXAMINE' }}
                    @if (post.publishedAt) {
                      &middot; {{ formatDate(post.publishedAt) }}
                    }
                  </span>
                  <h2 class="text-h4 post-title">
                    <a [routerLink]="['/blog', post.slug]">{{ post.title }}</a>
                  </h2>
                  <p class="text-body-sm post-desc">{{ post.excerpt }}</p>
                  <a class="card-link" [routerLink]="['/blog', post.slug]">Read article →</a>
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
  `,
  styles: `
    .page-hero { background: var(--color-midnight); color: var(--color-white); padding-block: var(--space-12); }
    .breadcrumb { display: flex; gap: var(--space-2); font-size: 0.875rem; color: rgba(255,255,255,0.68); margin-bottom: var(--space-4); }
    .breadcrumb a { color: rgba(255,255,255,0.82); text-decoration: none; }
    .page-hero__title { color: var(--color-white); margin: var(--space-2) 0 var(--space-4); }
    .page-hero__lead { color: rgba(255,255,255,0.82); max-width: 44rem; }
    .page-band { padding-block: var(--space-12); background: var(--color-bg-main); }
    .col-stack { display: flex; flex-direction: column; gap: var(--space-6); }
    .toolbar { display: flex; flex-wrap: wrap; gap: var(--space-3); justify-content: space-between; }
    .toolbar input { flex: 1; min-width: 14rem; }
    .grid-3 { display: grid; gap: var(--space-6); }
    .post-card { background: var(--color-white); border: 1px solid var(--color-border-subtle); border-top: 3px solid var(--color-bronze); border-radius: var(--radius-md); overflow: hidden; box-shadow: var(--shadow-subtle); display: flex; flex-direction: column; }
    .card-media { display: block; aspect-ratio: 16 / 9; background: var(--color-ocean-navy); overflow: hidden; }
    .card-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .card-body { padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); flex: 1; }
    .post-title { color: var(--color-ocean-navy); }
    .post-title a { color: inherit; text-decoration: none; }
    .post-desc { color: var(--color-text-secondary); flex: 1; }
    .card-link { color: var(--color-ocean-navy); font-weight: 600; font-size: 0.875rem; text-decoration: none; }
    .state-box { background: var(--color-white); border: 1px dashed var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-8); text-align: center; color: var(--color-text-secondary); }
    .state-box--error { border-color: var(--color-error, #b42318); color: var(--color-error, #b42318); }
    .pager { display: flex; justify-content: center; align-items: center; gap: var(--space-4); }
    @media (min-width: 768px) { .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlogComponent implements OnInit {
  private readonly contentService = inject(ContentService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly posts = signal<readonly ContentItem[]>([]);
  protected readonly meta = signal<ContentPaginationMeta>({
    page: 1, limit: 9, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false,
  });
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly searchQuery = signal('');
  protected readonly page = signal(1);
  protected readonly totalPages = computed(() => this.meta().totalPages || 1);

  ngOnInit(): void {
    this.loadPosts();
  }

  protected loadPosts(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.contentService
      .getPublicList({ contentType: 'blog', search: this.searchQuery(), page: this.page(), limit: 9 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.posts.set(res.items);
          this.meta.set(res.meta);
        },
        error: (err) => this.loadError.set(this.contentService.extractErrorMessage(err)),
      });
  }

  protected onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.loadPosts();
  }

  protected goToPage(next: number): void {
    if (next < 1 || next > this.totalPages()) return;
    this.page.set(next);
    this.loadPosts();
  }

  protected imageUrl(slug: string, fileId: string): string {
    return this.contentService.getPublicImageUrl(slug, fileId);
  }

  protected formatDate(value: string): string {
    return new Date(value).toLocaleDateString();
  }
}
