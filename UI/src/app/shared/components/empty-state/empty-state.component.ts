import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CardComponent } from '../card/card.component';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [CardComponent],
  template: `
    <app-card [variant]="dark() ? 'dark' : 'default'">
      <div class="empty-state">
        @if (eyebrow()) {
          <span class="text-label text-accent">{{ eyebrow() }}</span>
        }
        <h3 class="text-h3 empty-state-title">{{ title() }}</h3>
        @if (description()) {
          <p class="text-body-sm empty-state-desc" [class.is-dark]="dark()">
            {{ description() }}
          </p>
        }
        <div class="empty-state-actions">
          <ng-content />
        </div>
      </div>
    </app-card>
  `,
  styles: `
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-3);
      padding-block: var(--space-2);
    }

    .empty-state-title {
      margin-bottom: 0;
    }

    .empty-state-desc {
      color: var(--color-text-secondary);
      max-width: 36rem;
      margin-bottom: 0;

      &.is-dark {
        color: var(--color-text-inverse-secondary);
      }
    }

    .empty-state-actions:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string>('');
  readonly eyebrow = input<string>('');
  readonly dark = input<boolean>(false);
}
