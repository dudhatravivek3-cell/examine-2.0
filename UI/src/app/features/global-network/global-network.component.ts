import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GLOBAL_NETWORK_CONTENT } from '../../core/config/company-content.config';

@Component({
  selector: 'app-global-network',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-hero section--dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span><span>Global Network</span>
        </nav>
        <span class="text-label text-accent">{{ content.eyebrow }}</span>
        <h1 class="text-h1 page-hero__title">{{ content.title }}</h1>
        <p class="text-body-lg page-hero__lead">{{ content.lead }}</p>
      </div>
    </section>

    <section class="page-band">
      <div class="container">
        <div class="grid-3">
          @for (item of content.highlights; track item.title) {
            <article class="info-card info-card--accent">
              <span class="text-label text-accent">{{ item.eyebrow }}</span>
              <h2 class="text-h4 info-card__title">{{ item.title }}</h2>
              <p class="text-body-sm info-card__desc">{{ item.description }}</p>
            </article>
          }
        </div>
        <div class="cta-row">
          <a class="btn btn--primary" routerLink="/products">Explore Products</a>
          <a class="btn btn--bronze-outline" routerLink="/services">Export &amp; Logistics</a>
          <a class="btn btn--secondary" routerLink="/contact">Contact Trade Desk</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .page-hero { background: var(--color-midnight); color: var(--color-white); padding-block: var(--space-12); }
    .breadcrumb { display: flex; gap: var(--space-2); font-size: 0.875rem; color: rgba(255,255,255,0.68); margin-bottom: var(--space-4); }
    .breadcrumb a { color: rgba(255,255,255,0.82); text-decoration: none; }
    .page-hero__title { color: var(--color-white); margin: var(--space-2) 0 var(--space-4); max-width: 48rem; }
    .page-hero__lead { color: rgba(255,255,255,0.82); max-width: 44rem; }
    .page-band { padding-block: var(--space-12); background: var(--color-bg-main); }
    .grid-3 { display: grid; gap: var(--space-6); }
    .info-card { background: var(--color-white); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-6); box-shadow: var(--shadow-subtle); display: flex; flex-direction: column; gap: var(--space-3); }
    .info-card--accent { border-top: 3px solid var(--color-bronze); }
    .info-card__title { color: var(--color-ocean-navy); }
    .info-card__desc { color: var(--color-text-secondary); }
    .cta-row { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-8); }
    @media (min-width: 768px) { .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobalNetworkComponent {
  protected readonly content = GLOBAL_NETWORK_CONTENT;
}
