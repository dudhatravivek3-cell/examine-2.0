import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ContentItem } from '../../models/content.model';
import { ContentService } from '../../services/content.service';
import { BadgeComponent } from '../../shared/components/badge/badge.component';

@Component({
  selector: 'app-article-detail',
  standalone: true,
  imports: [RouterLink, BadgeComponent],
  template: `
    @if (loading()) {
      <section class="page-band"><div class="container"><div class="state-box">Loading article…</div></div></section>
    } @else if (loadError()) {
      <section class="page-band">
        <div class="container">
          <div class="state-box">
            <h1 class="text-h3">Article Not Found</h1>
            <p class="text-body-sm">{{ loadError() }}</p>
            <div class="cta-row">
              <a class="btn btn--primary btn--sm" routerLink="/insights">Knowledge Centre</a>
              <a class="btn btn--secondary btn--sm" routerLink="/blog">Blog</a>
            </div>
          </div>
        </div>
      </section>
    } @else if (article(); as item) {
      <section class="page-hero section--dark">
        <div class="container">
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <a routerLink="/">Home</a><span aria-hidden="true">/</span>
            <a [routerLink]="item.contentType === 'blog' ? '/blog' : '/insights'">
              {{ item.contentType === 'blog' ? 'Blog' : 'Knowledge Centre' }}
            </a>
            <span aria-hidden="true">/</span><span>{{ item.title }}</span>
          </nav>
          <app-badge variant="bronze">{{ typeLabel(item.contentType) }}</app-badge>
          <h1 class="text-h1 page-hero__title">{{ item.title }}</h1>
          @if (item.excerpt) {
            <p class="text-body-lg page-hero__lead">{{ item.excerpt }}</p>
          }
          <div class="meta-row text-caption">
            @if (item.author) { <span>By {{ item.author }}</span> }
            @if (item.publishedAt) { <span>Published {{ formatDate(item.publishedAt) }}</span> }
            @if (item.categoryName) { <span>{{ item.categoryName }}</span> }
          </div>
        </div>
      </section>

      <section class="page-band">
        <div class="container article-layout">
          <article class="article-card">
            @if (item.featuredImage; as img) {
              <img class="featured-img" [src]="imageUrl(item.slug, img.fileId)" [alt]="img.alt || item.title" />
            }
            <div class="article-body" [innerHTML]="item.body"></div>

            @if (item.tags.length > 0) {
              <div class="tag-row">
                @for (tag of item.tags; track tag) {
                  <span class="tag-chip">#{{ tag }}</span>
                }
              </div>
            }
          </article>

          <aside class="side-stack">
            @if (item.relatedProducts.length > 0) {
              <div class="side-card">
                <span class="text-label text-accent">Related Products</span>
                <div class="side-list">
                  @for (prod of item.relatedProducts; track prod.id) {
                    <a class="side-link" [routerLink]="['/products', prod.slug]">{{ prod.name }} →</a>
                  }
                </div>
              </div>
            }

            @if (related().length > 0) {
              <div class="side-card">
                <span class="text-label text-accent">Related Articles</span>
                <div class="side-list">
                  @for (rel of related(); track rel.id) {
                    <a class="side-link" [routerLink]="[rel.contentType === 'blog' ? '/blog' : '/insights', rel.slug]">
                      {{ rel.title }} →
                    </a>
                  }
                </div>
              </div>
            }
          </aside>
        </div>
      </section>
    }
  `,
  styles: `
    .page-hero { background: var(--color-midnight); color: var(--color-white); padding-block: var(--space-12); }
    .breadcrumb { display: flex; flex-wrap: wrap; gap: var(--space-2); font-size: 0.875rem; color: rgba(255,255,255,0.68); margin-bottom: var(--space-4); }
    .breadcrumb a { color: rgba(255,255,255,0.82); text-decoration: none; }
    .page-hero__title { color: var(--color-white); margin: var(--space-3) 0; max-width: 52rem; }
    .page-hero__lead { color: rgba(255,255,255,0.82); max-width: 46rem; }
    .meta-row { display: flex; flex-wrap: wrap; gap: var(--space-4); margin-top: var(--space-4); color: rgba(255,255,255,0.72); }
    .page-band { padding-block: var(--space-12); background: var(--color-bg-main); }
    .article-layout { display: grid; gap: var(--space-6); }
    .article-card { background: var(--color-white); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-6); box-shadow: var(--shadow-subtle); min-width: 0; }
    .featured-img { width: 100%; max-height: 26rem; object-fit: cover; border-radius: var(--radius-sm); margin-bottom: var(--space-6); display: block; }
    .article-body { line-height: 1.7; color: var(--color-text-primary); overflow-wrap: anywhere; }
    .tag-row { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-6); padding-top: var(--space-4); border-top: 1px solid var(--color-border-subtle); }
    .tag-chip { font-size: 0.75rem; padding: 3px 10px; border-radius: var(--radius-pill); background: var(--color-bg-main); color: var(--color-text-secondary); }
    .side-stack { display: flex; flex-direction: column; gap: var(--space-4); }
    .side-card { background: var(--color-white); border: 1px solid var(--color-border-subtle); border-top: 3px solid var(--color-bronze); border-radius: var(--radius-md); padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); }
    .side-list { display: flex; flex-direction: column; gap: var(--space-2); }
    .side-link { color: var(--color-ocean-navy); font-weight: 600; font-size: 0.875rem; text-decoration: none; }
    .side-link:hover { color: var(--color-bronze); }
    .state-box { background: var(--color-white); border: 1px dashed var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-10); text-align: center; display: flex; flex-direction: column; align-items: center; gap: var(--space-4); }
    .cta-row { display: flex; gap: var(--space-3); }
    @media (min-width: 1024px) { .article-layout { grid-template-columns: 2.2fr 1fr; align-items: start; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly contentService = inject(ContentService);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly article = signal<ContentItem | null>(null);
  protected readonly related = signal<readonly ContentItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug');
      if (slug) this.loadArticle(slug);
    });
  }

  protected typeLabel(type: ContentItem['contentType']): string {
    return this.contentService.contentTypeLabel(type);
  }

  protected imageUrl(slug: string, fileId: string): string {
    return this.contentService.getPublicImageUrl(slug, fileId);
  }

  protected formatDate(value: string): string {
    return new Date(value).toLocaleDateString();
  }

  private loadArticle(slug: string): void {
    this.loading.set(true);
    this.loadError.set('');
    this.contentService
      .getPublicBySlug(slug)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.article.set(res.item);
          this.related.set(res.related);
          const seoTitle = res.item.seoTitle || res.item.title;
          this.titleService.setTitle(`EXAMINE — ${seoTitle}`);
          if (res.item.seoDescription || res.item.excerpt) {
            this.metaService.updateTag({
              name: 'description',
              content: res.item.seoDescription || res.item.excerpt,
            });
          }
        },
        error: (err) => {
          this.article.set(null);
          this.loadError.set(this.contentService.extractErrorMessage(err));
        },
      });
  }
}
