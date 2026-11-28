import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type CardVariant = 'default' | 'elevated' | 'dark';

@Component({
  selector: 'app-card',
  standalone: true,
  template: `
    <article [class]="cardClasses()">
      <ng-content />
    </article>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardComponent {
  readonly variant = input<CardVariant>('default');
  readonly interactive = input<boolean>(false);

  protected readonly cardClasses = computed(() => {
    const classes = ['card'];
    if (this.variant() === 'elevated') {
      classes.push('card--elevated');
    } else if (this.variant() === 'dark') {
      classes.push('card--dark');
    }
    if (this.interactive()) {
      classes.push('card--interactive');
    }
    return classes.join(' ');
  });
}
