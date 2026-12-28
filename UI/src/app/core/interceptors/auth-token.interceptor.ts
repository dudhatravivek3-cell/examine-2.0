import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminAuthService } from '../../services/admin-auth.service';

export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AdminAuthService);
  const isApiRequest = req.url.startsWith(environment.apiBaseUrl);
  const isLoginRequest = req.url.endsWith('/auth/login');

  if (!isApiRequest) {
    return next(req);
  }

  let outgoingReq = req;
  if (!isLoginRequest) {
    const token = authService.getValidToken();
    if (token) {
      outgoingReq = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
    }
  }

  return next(outgoingReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && !isLoginRequest && error.status === 401) {
        const code = (error.error as { error?: { code?: string } } | null)?.error?.code;
        authService.logout(code === 'TOKEN_EXPIRED' ? 'expired' : 'unauthorized');
      }
      return throwError(() => error);
    }),
  );
};
