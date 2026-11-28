import { TestBed } from '@angular/core/testing';
import { HeroPrototypeComponent } from './hero-prototype.component';

describe('HeroPrototypeComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeroPrototypeComponent],
    }).compileComponents();
  });

  it('should create and render static fallback gracefully when WebGL is unavailable', () => {
    const fixture = TestBed.createComponent(HeroPrototypeComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance).toBeTruthy();
    expect(el.querySelector('.prototype-title')?.textContent).toContain('3D Maritime Hero Evaluation');
    // jsdom has no WebGL context, so the static fallback must be rendered without throwing
    expect(el.querySelector('.static-fallback')).toBeTruthy();
  });

  it('should downgrade quality tier when sustained FPS drops below threshold', () => {
    const fixture = TestBed.createComponent(HeroPrototypeComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      qualityTier: () => string;
      evaluateAdaptiveQuality: (fps: number) => void;
    };

    expect(cmp.qualityTier()).toBe('high');
    cmp.evaluateAdaptiveQuality(30);
    cmp.evaluateAdaptiveQuality(30);
    expect(cmp.qualityTier()).toBe('medium');

    cmp.evaluateAdaptiveQuality(30);
    cmp.evaluateAdaptiveQuality(30);
    expect(cmp.qualityTier()).toBe('low');
  });
});
