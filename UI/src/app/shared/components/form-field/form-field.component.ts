import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-form-field',
  standalone: true,
  template: `
    <div class="form-group">
      @if (label()) {
        <label
          class="form-label"
          [class.form-label--required]="required()"
          [attr.for]="forId() || null"
        >
          {{ label() }}
        </label>
      }

      <ng-content />

      @if (errorText()) {
        <span class="form-error" role="alert">{{ errorText() }}</span>
      } @else if (helpText()) {
        <span class="form-help">{{ helpText() }}</span>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormFieldComponent {
  readonly label = input<string>('');
  readonly forId = input<string>('');
  readonly required = input<boolean>(false);
  readonly helpText = input<string>('');
  readonly errorText = input<string>('');
}
