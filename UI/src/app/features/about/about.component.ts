import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ABOUT_CONTENT } from '../../core/config/company-content.config';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-hero section--dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span><span>About</span>
        </nav>
        <span class="text-label text-accent">{{ content.eyebrow }}</span>
        <h1 class="text-h1 page-hero__title">{{ content.title }}</h1>
        <p class="text-body-lg page-hero__lead">{{ content.lead }}</p>
      </div>
    </section>

    <section class="page-band">
      <div class="container">
        <div class="grid-3">
          @for (pillar of content.pillars; track pillar.title) {
            <article class="info-card info-card--accent">
              <span class="text-label text-accent">{{ pillar.eyebrow }}</span>
              <h2 class="text-h4 info-card__title">{{ pillar.title }}</h2>
              <p class="text-body-sm info-card__desc">{{ pillar.description }}</p>
            </article>
          }
        </div>
      </div>
    </section>

    <section class="page-band page-band--surface">
      <div class="container">
        <span class="text-label text-accent">Operating Flow</span>
        <h2 class="text-h2 section-title">How We Engage</h2>
        <div class="grid-3">
          @for (step of content.processSteps; track step.title) {
            <article class="info-card">
              <h3 class="text-h4 info-card__title">{{ step.title }}</h3>
              <p class="text-body-sm info-card__desc">{{ step.description }}</p>
            </article>
          }
        </div>
        <div class="cta-row">
          <a class="btn btn--primary" routerLink="/products">Explore Products</a>
          <a class="btn btn--bronze-outline" routerLink="/services">Export &amp; Logistics</a>
          <a class="btn btn--secondary" routerLink="/infrastructure">View Infrastructure</a>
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
    .page-band--surface { background: var(--color-white); border-top: 1px solid var(--color-border-subtle); }
    .section-title { color: var(--color-ocean-navy); margin: var(--space-2) 0 var(--space-6); }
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
export class AboutComponent {
  protected readonly content = ABOUT_CONTENT;
}
