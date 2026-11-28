import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Products"
      eyebrow="EXAMINE V2 — Route Placeholder"
      description="Products route placeholder. Module design and content will be implemented in a future task."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsComponent {}
