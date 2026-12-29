import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KNOWLEDGE_CENTRE_ITEMS } from '../../core/config/company-content.config';

@Component({
  selector: 'app-insights',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-hero section--dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span><span>Insights</span>
        </nav>
        <span class="text-label text-accent">Knowledge Centre</span>
        <h1 class="text-h1 page-hero__title">Trade Guides &amp; Process Insights</h1>
        <p class="text-body-lg page-hero__lead">
          Practical guidance on preparing export shipment briefs, understanding availability
          statuses, and working through our inquiry process.
        </p>
      </div>
    </section>

    <section class="page-band">
      <div class="container">
        <div class="grid-3">
          @for (item of articles; track item.id) {
            <article class="info-card info-card--accent">
              <span class="text-label text-muted">{{ item.category }}</span>
              <h2 class="text-h4 info-card__title">{{ item.title }}</h2>
              <p class="text-body-sm info-card__desc">{{ item.summary }}</p>
              <a class="card-link" [routerLink]="item.ctaRoute">{{ item.ctaLabel }} →</a>
            </article>
          }
        </div>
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
    .grid-3 { display: grid; gap: var(--space-6); }
    .info-card { background: var(--color-white); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-6); box-shadow: var(--shadow-subtle); display: flex; flex-direction: column; gap: var(--space-3); }
    .info-card--accent { border-top: 3px solid var(--color-bronze); }
    .info-card__title { color: var(--color-ocean-navy); }
    .info-card__desc { color: var(--color-text-secondary); flex: 1; }
    .card-link { color: var(--color-ocean-navy); font-weight: 600; font-size: 0.875rem; text-decoration: none; }
    .card-link:hover { color: var(--color-bronze); }
    @media (min-width: 768px) { .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InsightsComponent {
  protected readonly articles = KNOWLEDGE_CENTRE_ITEMS;
}
