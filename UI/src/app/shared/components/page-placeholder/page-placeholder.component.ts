import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-page-placeholder',
  standalone: true,
  templateUrl: './page-placeholder.component.html',
  styleUrl: './page-placeholder.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagePlaceholderComponent {
  readonly title = input.required<string>();
  readonly eyebrow = input<string>('EXAMINE V2');
  readonly description = input<string>(
    'Foundation route placeholder. Content and modules will be implemented in subsequent tasks.',
  );
}
