import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { AdminLoginComponent } from './admin-login.component';

describe('AdminLoginComponent', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap({ reason: 'expired' }),
            },
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('should display expired session notice and validate empty login submission', () => {
    const fixture = TestBed.createComponent(AdminLoginComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.login-alert--notice')?.textContent).toContain('expired');

    const form = el.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const errors = Array.from(el.querySelectorAll('.form-error')).map((e) => e.textContent?.trim());
    expect(errors).toEqual(['Email address is required.', 'Password is required.']);
  });

  it('should display API error on invalid credentials and navigate on success', () => {
    const fixture = TestBed.createComponent(AdminLoginComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const emailInput = el.querySelector('#admin-email') as HTMLInputElement;
    const passInput = el.querySelector('#admin-password') as HTMLInputElement;
    emailInput.value = 'admin@examine.example';
    emailInput.dispatchEvent(new Event('input'));
    passInput.value = 'WrongPassword';
    passInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = el.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const failedReq = httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`);
    failedReq.flush(
      { success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(el.querySelector('.login-alert--error')?.textContent).toContain('Invalid email or password');

    const navSpy = { calledWith: '' };
    const origNavigateByUrl = router.navigateByUrl.bind(router);
    router.navigateByUrl = (url: string) => {
      navSpy.calledWith = url;
      return origNavigateByUrl(url);
    };

    passInput.value = 'CorrectPass#2026';
    passInput.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const successReq = httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`);
    successReq.flush({
      success: true,
      message: 'Login successful',
      data: {
        accessToken: 'a.b.c',
        tokenType: 'Bearer',
        expiresIn: '1h',
        user: { id: '1', name: 'Admin', email: 'admin@examine.example', role: 'super_admin' },
      },
    });

    expect(navSpy.calledWith).toBe('/admin/dashboard');
  });
});
