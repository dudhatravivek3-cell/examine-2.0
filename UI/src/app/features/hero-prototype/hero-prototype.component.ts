import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import {
  CameraPresetId,
  MaritimeSceneComponent,
} from '../../shared/components/maritime-scene/maritime-scene.component';

@Component({
  selector: 'app-hero-prototype',
  standalone: true,
  imports: [MaritimeSceneComponent],
  templateUrl: './hero-prototype.component.html',
  styleUrl: './hero-prototype.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroPrototypeComponent {
  protected readonly scene = viewChild<MaritimeSceneComponent>('maritimeScene');
  protected readonly forceFallback = signal(false);

  protected toggleFallbackPreview(): void {
    this.forceFallback.update((value) => !value);
    queueMicrotask(() => this.scene()?.syncLoop());
  }

  protected selectCameraPreset(presetId: CameraPresetId): void {
    this.scene()?.selectCameraPreset(presetId);
  }

  protected replayChoreography(): void {
    this.scene()?.replayChoreography();
  }

  protected onPointerMove(event: PointerEvent): void {
    this.scene()?.onPointerMove(event);
  }
}
