import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeVariant = 'neutral' | 'navy' | 'bronze' | 'success' | 'warning' | 'error';

@Component({
  selector: 'app-badge',
  standalone: true,
  template: `
    <span [class]="'badge badge--' + variant()">
      <ng-content />
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BadgeComponent {
  readonly variant = input<BadgeVariant>('neutral');
}
