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
    expect(el.querySelector('app-maritime-scene .static-fallback')).toBeTruthy();
  });

  it('should downgrade quality tier when sustained FPS drops below threshold', () => {
    const fixture = TestBed.createComponent(HeroPrototypeComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      scene: () => {
        qualityTier: () => string;
        evaluateAdaptiveQuality: (fps: number) => void;
      };
    };

    const scene = cmp.scene();
    expect(scene.qualityTier()).toBe('high');
    scene.evaluateAdaptiveQuality(30);
    scene.evaluateAdaptiveQuality(30);
    expect(scene.qualityTier()).toBe('medium');

    scene.evaluateAdaptiveQuality(30);
    scene.evaluateAdaptiveQuality(30);
    expect(scene.qualityTier()).toBe('low');
  });

  it('should switch camera viewpoints smoothly without errors', () => {
    const fixture = TestBed.createComponent(HeroPrototypeComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const buttons = el.querySelectorAll('.prototype-presets button');
    expect(buttons.length).toBeGreaterThanOrEqual(3);

    (buttons[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');

    (buttons[2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(buttons[2].getAttribute('aria-pressed')).toBe('true');
  });

  it('should replay cinematic choreography and reset active preset to hero', () => {
    const fixture = TestBed.createComponent(HeroPrototypeComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      scene: () => { activePreset: () => string };
      selectCameraPreset: (id: 'hero' | 'bridge' | 'horizon') => void;
      replayChoreography: () => void;
    };

    cmp.selectCameraPreset('bridge');
    expect(cmp.scene().activePreset()).toBe('bridge');

    cmp.replayChoreography();
    expect(cmp.scene().activePreset()).toBe('hero');
  });
});
