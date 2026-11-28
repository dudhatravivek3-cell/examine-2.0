import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="not-found-section">
      <div class="container">
        <div class="not-found-card">
          <span class="not-found-code">404</span>
          <h1 class="not-found-title">Page Not Found</h1>
          <p class="not-found-description">
            The requested route does not exist. Return to the Home page to continue.
          </p>
          <a class="not-found-link" routerLink="/">Return to Home</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .not-found-section {
      padding-block: var(--space-12);

      @media (min-width: 768px) {
        padding-block: var(--space-16);
      }
    }

    .not-found-card {
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border-subtle);
      border-top: 3px solid var(--color-ocean-navy);
      border-radius: var(--radius-md);
      padding: var(--space-8);
      box-shadow: var(--shadow-subtle);
      max-width: 40rem;
    }

    .not-found-code {
      display: inline-block;
      font-size: 0.875rem;
      font-weight: 600;
      letter-spacing: 0.14em;
      color: var(--color-bronze);
      margin-bottom: var(--space-2);
    }

    .not-found-title {
      font-family: var(--font-display);
      font-size: clamp(1.75rem, 3vw, 2.25rem);
      font-weight: 400;
      color: var(--color-ocean-navy);
      margin-bottom: var(--space-3);
    }

    .not-found-description {
      color: var(--color-text-secondary);
      margin-bottom: var(--space-6);
    }

    .not-found-link {
      display: inline-block;
      padding: var(--space-3) var(--space-6);
      background-color: var(--color-ocean-navy);
      color: var(--color-white);
      font-size: 0.875rem;
      font-weight: 500;
      border-radius: var(--radius-sm);
      transition: background-color var(--transition-fast);

      &:hover {
        background-color: var(--color-midnight);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {}
