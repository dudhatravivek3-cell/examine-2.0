import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminAuthService } from '../../../services/admin-auth.service';
import {
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
} from '../../../shared';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CardComponent, BadgeComponent, ButtonComponent, EmptyStateComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardComponent {
  private readonly authService = inject(AdminAuthService);

  protected readonly currentAdmin = this.authService.currentAdmin;
  protected readonly verifying = signal(false);
  protected readonly verificationMessage = signal<string | null>(null);

  protected verifySession(): void {
    this.verifying.set(true);
    this.verificationMessage.set(null);

    this.authService
      .fetchCurrentAdmin()
      .pipe(finalize(() => this.verifying.set(false)))
      .subscribe({
        next: (admin) => {
          this.verificationMessage.set(`Session verified for ${admin.email} (${admin.role}).`);
        },
        error: (err: unknown) => {
          this.verificationMessage.set(this.authService.extractErrorMessage(err));
        },
      });
  }
}
