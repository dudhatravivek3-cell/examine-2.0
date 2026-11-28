import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MaritimeSceneComponent } from '../../shared/components/maritime-scene/maritime-scene.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, MaritimeSceneComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  protected readonly scene = viewChild<MaritimeSceneComponent>('maritimeScene');

  protected onPointerMove(event: PointerEvent): void {
    this.scene()?.onPointerMove(event);
  }
}
