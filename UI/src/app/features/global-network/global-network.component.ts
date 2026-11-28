import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-global-network',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Global Network"
      eyebrow="EXAMINE V2 — Route Placeholder"
      description="Global Network route placeholder. Module design and content will be implemented in a future task."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobalNetworkComponent {}
