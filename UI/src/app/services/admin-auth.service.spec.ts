import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { environment } from '../../environments/environment';
import { routes } from '../app.routes';
import { adminAuthGuard } from '../core/guards/admin-auth.guard';
import { authTokenInterceptor } from '../core/interceptors/auth-token.interceptor';
import { AdminAuthService } from './admin-auth.service';

function makeJwtWithExp(expOffsetSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  const payload = btoa(JSON.stringify({ sub: '123', email: 'admin@examine.example', role: 'super_admin', exp }));
  return `${header}.${payload}.signature`;
}

describe('AdminAuthService, Guard & Interceptor', () => {
  let service: AdminAuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AdminAuthService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('should authenticate via POST /auth/login, store JWT without password, and clear on logout', () => {
    const token = makeJwtWithExp(3600);
    let loggedInEmail = '';

    service.login({ email: 'admin@examine.example', password: 'SecretPassword#1' }).subscribe((res) => {
      loggedInEmail = res.user.email;
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('Authorization')).toBe(false);

    req.flush({
      success: true,
      message: 'Login successful',
      data: {
        accessToken: token,
        tokenType: 'Bearer',
        expiresIn: '1h',
        user: {
          id: '123',
          name: 'Root Admin',
          email: 'admin@examine.example',
          role: 'super_admin',
        },
      },
    });

    expect(loggedInEmail).toBe('admin@examine.example');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.currentAdmin()?.role).toBe('super_admin');

    const storedRaw = sessionStorage.getItem('examine_admin_session') ?? '';
    expect(storedRaw).toContain(token);
    expect(storedRaw).not.toContain('SecretPassword#1');

    service.logout();
    expect(service.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('examine_admin_session')).toBeNull();
  });

  it('should reject expired JWT tokens cleanly', () => {
    const expiredToken = makeJwtWithExp(-60);
    sessionStorage.setItem(
      'examine_admin_session',
      JSON.stringify({
        accessToken: expiredToken,
        expiresAtMs: Date.now() - 60000,
        user: { id: '123', name: 'Root', email: 'admin@examine.example', role: 'admin' },
      }),
    );

    expect(service.getValidToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('adminAuthGuard should redirect unauthenticated users to /admin/login', () => {
    const result = TestBed.runInInjectionContext(() =>
      adminAuthGuard({} as ActivatedRouteSnapshot, { url: '/admin/dashboard' } as RouterStateSnapshot),
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe(
      '/admin/login?reason=unauthorized&redirect=%2Fadmin%2Fdashboard',
    );
  });

  it('authTokenInterceptor should attach Bearer token and logout on 401 TOKEN_EXPIRED', () => {
    const token = makeJwtWithExp(3600);
    sessionStorage.setItem(
      'examine_admin_session',
      JSON.stringify({
        accessToken: token,
        expiresAtMs: Date.now() + 3600_000,
        user: { id: '123', name: 'Root', email: 'admin@examine.example', role: 'admin' },
      }),
    );

    // Re-create injector state? No, test through login or direct fetch:
    service.login({ email: 'admin@examine.example', password: 'pw' }).subscribe();
    httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`).flush({
      success: true,
      message: 'ok',
      data: {
        accessToken: token,
        tokenType: 'Bearer',
        expiresIn: '1h',
        user: { id: '123', name: 'Root', email: 'admin@examine.example', role: 'admin' },
      },
    });

    service.fetchCurrentAdmin().subscribe({ error: () => undefined });
    const meReq = httpMock.expectOne(`${environment.apiBaseUrl}/admin/me`);
    expect(meReq.request.headers.get('Authorization')).toBe(`Bearer ${token}`);

    meReq.flush(
      { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Authentication token has expired' } },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(service.isAuthenticated()).toBe(false);
  });
});
