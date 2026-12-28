import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminAuthService } from '../../services/admin-auth.service';

export const adminAuthGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AdminAuthService);
  const router = inject(Router);

  if (authService.getValidToken()) {
    return true;
  }

  const wasExpired = authService.hasExpiredSession();
  authService.clearSession();

  return router.createUrlTree(['/admin/login'], {
    queryParams: {
      reason: wasExpired ? 'expired' : 'unauthorized',
      redirect: state.url,
    },
  });
};

export const adminGuestGuard: CanActivateFn = () => {
  const authService = inject(AdminAuthService);
  const router = inject(Router);

  if (authService.getValidToken()) {
    return router.createUrlTree(['/admin/dashboard']);
  }

  return true;
};
