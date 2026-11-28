import { TestBed } from '@angular/core/testing';
import { ComponentsPreviewComponent } from '../../features/components-preview/components-preview.component';

describe('Shared UI Components', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComponentsPreviewComponent],
    }).compileComponents();
  });

  it('should render all shared components in the preview page', () => {
    const fixture = TestBed.createComponent(ComponentsPreviewComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('app-button').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('app-card').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('app-badge').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('app-form-field').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('app-loading').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('app-empty-state').length).toBeGreaterThan(0);
  });
});
