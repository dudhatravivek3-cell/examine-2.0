import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTACT_CONTENT } from '../../core/config/company-content.config';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-hero section--dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span><span>Contact</span>
        </nav>
        <span class="text-label text-accent">{{ content.eyebrow }}</span>
        <h1 class="text-h1 page-hero__title">{{ content.title }}</h1>
        <p class="text-body-lg page-hero__lead">{{ content.lead }}</p>
      </div>
    </section>

    <section class="page-band">
      <div class="container">
        <div class="grid-3">
          @for (channel of content.channels; track channel.label) {
            <article class="info-card info-card--accent">
              <span class="text-label text-accent">{{ channel.label }}</span>
              <h2 class="text-h4 info-card__title">{{ channel.value }}</h2>
              <p class="text-caption text-muted">{{ channel.note }}</p>
            </article>
          }
        </div>

        <div class="grid-2 routing-grid">
          <article class="info-card">
            <span class="text-label text-accent">For International Buyers</span>
            <h2 class="text-h3 info-card__title">Product Inquiry &amp; Quotation</h2>
            <p class="text-body-sm info-card__desc">
              Select a published product from our catalogue to submit specifications, quantity, and
              destination requirements directly into our review queue.
            </p>
            <div class="cta-row">
              <a class="btn btn--primary" routerLink="/products">Go to Product Catalogue</a>
            </div>
          </article>

          <article class="info-card">
            <span class="text-label text-accent">For Indian Sellers</span>
            <h2 class="text-h3 info-card__title">Export &amp; Shipment Inquiry</h2>
            <p class="text-body-sm info-card__desc">
              Already have an overseas buyer? Submit your cargo, origin, destination, and required
              export assistance details using our dedicated shipment form.
            </p>
            <div class="cta-row">
              <a class="btn btn--bronze-outline" routerLink="/services">
                Go to Export &amp; Logistics
              </a>
            </div>
          </article>
        </div>

        <div id="privacy" class="legal-note">
          <h3 class="text-h4 info-card__title">Privacy &amp; Terms</h3>
          <p id="terms" class="text-body-sm info-card__desc">
            Information submitted through product or shipment inquiries is used solely to review and
            respond to your request. Internal inventory records and private documents are never
            exposed publicly.
          </p>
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
    .grid-3, .grid-2 { display: grid; gap: var(--space-6); }
    .routing-grid { margin-top: var(--space-8); }
    .info-card { background: var(--color-white); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-6); box-shadow: var(--shadow-subtle); display: flex; flex-direction: column; gap: var(--space-3); }
    .info-card--accent { border-top: 3px solid var(--color-bronze); }
    .info-card__title { color: var(--color-ocean-navy); overflow-wrap: anywhere; }
    .info-card__desc { color: var(--color-text-secondary); flex: 1; }
    .cta-row { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-2); }
    .legal-note { margin-top: var(--space-8); padding: var(--space-6); background: var(--color-white); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); display: flex; flex-direction: column; gap: var(--space-2); }
    @media (min-width: 768px) {
      .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactComponent {
  protected readonly content = CONTACT_CONTENT;
}
