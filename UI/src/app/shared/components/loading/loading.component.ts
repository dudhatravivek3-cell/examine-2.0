import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type LoadingSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-loading',
  standalone: true,
  template: `
    <div
      class="loading"
      [class.loading--inline]="inline()"
      [class.loading--inverse]="tone() === 'inverse'"
      role="status"
      aria-live="polite"
    >
      <span [class]="'loading-spinner loading-spinner--' + size()" aria-hidden="true"></span>
      @if (label()) {
        <span class="loading-label text-body-sm">{{ label() }}</span>
      }
    </div>
  `,
  styles: `
    .loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-3);
      padding: var(--space-6);
      color: var(--color-text-secondary);
    }

    .loading--inline {
      display: inline-flex;
      flex-direction: row;
      padding: 0;
      gap: var(--space-2);
    }

    .loading--inverse {
      color: var(--color-text-inverse-secondary);

      .loading-spinner {
        border-color: rgba(255, 255, 255, 0.22);
        border-top-color: var(--color-bronze);
      }
    }

    .loading-spinner {
      display: inline-block;
      border-radius: 50%;
      border: 2px solid var(--color-border);
      border-top-color: var(--color-ocean-navy);
      animation: examine-spin 0.75s linear infinite;
    }

    .loading-spinner--sm {
      width: 1rem;
      height: 1rem;
    }

    .loading-spinner--md {
      width: 1.75rem;
      height: 1.75rem;
      border-width: 2.5px;
    }

    .loading-spinner--lg {
      width: 2.5rem;
      height: 2.5rem;
      border-width: 3px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadingComponent {
  readonly label = input<string>('Loading...');
  readonly size = input<LoadingSize>('md');
  readonly inline = input<boolean>(false);
  readonly tone = input<'default' | 'inverse'>('default');
}
