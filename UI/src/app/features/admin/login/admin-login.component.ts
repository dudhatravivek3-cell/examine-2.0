import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminAuthService } from '../../../services/admin-auth.service';
import { BadgeComponent, ButtonComponent, CardComponent, FormFieldComponent } from '../../../shared';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    FormFieldComponent,
  ],
  templateUrl: './admin-login.component.html',
  styleUrl: './admin-login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AdminAuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly noticeMessage = signal<string | null>(null);

  protected readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  private redirectTarget = '/admin/dashboard';

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const reason = params.get('reason');
    const redirect = params.get('redirect');

    if (redirect && redirect.startsWith('/admin') && !redirect.startsWith('/admin/login')) {
      this.redirectTarget = redirect;
    }

    if (reason === 'expired') {
      this.noticeMessage.set('Your admin session has expired. Please sign in again.');
    } else if (reason === 'unauthorized') {
      this.noticeMessage.set('Please sign in to access the admin portal.');
    }
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected getEmailError(): string {
    const ctrl = this.loginForm.controls.email;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Email address is required.';
    }
    if (ctrl.hasError('email')) {
      return 'Enter a valid email address.';
    }
    return '';
  }

  protected getPasswordError(): string {
    const ctrl = this.loginForm.controls.password;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Password is required.';
    }
    return '';
  }

  protected onSubmit(): void {
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const { email, password } = this.loginForm.getRawValue();

    this.authService
      .login({ email, password })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          void this.router.navigateByUrl(this.redirectTarget);
        },
        error: (err: unknown) => {
          this.errorMessage.set(this.authService.extractErrorMessage(err));
        },
      });
  }
}
