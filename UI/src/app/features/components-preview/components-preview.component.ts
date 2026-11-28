import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
  FormFieldComponent,
  LoadingComponent,
} from '../../shared';

@Component({
  selector: 'app-components-preview',
  standalone: true,
  imports: [
    ButtonComponent,
    CardComponent,
    BadgeComponent,
    FormFieldComponent,
    LoadingComponent,
    EmptyStateComponent,
  ],
  templateUrl: './components-preview.component.html',
  styleUrl: './components-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComponentsPreviewComponent {
  protected readonly isLoading = signal(false);
  protected readonly clickCount = signal(0);

  protected toggleLoading(): void {
    this.isLoading.update((v) => !v);
  }

  protected incrementClicks(): void {
    this.clickCount.update((c) => c + 1);
  }
}
