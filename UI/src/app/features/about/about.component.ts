import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="About"
      eyebrow="EXAMINE V2 — Route Placeholder"
      description="About route placeholder. Module design and content will be implemented in a future task."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutComponent {}
