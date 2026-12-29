import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { AdminAuthService } from '../../services/admin-auth.service';
import { AdminLayoutComponent } from './admin-layout.component';

describe('AdminLayoutComponent', () => {
  beforeEach(async () => {
    sessionStorage.setItem(
      'examine_admin_session',
      JSON.stringify({
        accessToken: 'a.b.c',
        expiresAtMs: Date.now() + 3600_000,
        user: { id: '1', name: 'Root Admin', email: 'root@examine.example', role: 'super_admin' },
      }),
    );

    await TestBed.configureTestingModule({
      imports: [AdminLayoutComponent],
      providers: [provideRouter(routes), provideHttpClient()],
    }).compileComponents();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should render sidebar navigation, admin identity, and clear session on logout', () => {
    const fixture = TestBed.createComponent(AdminLayoutComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const authService = TestBed.inject(AdminAuthService);

    const navLinks = Array.from(el.querySelectorAll('.sidebar-link')).map((link) =>
      link.textContent?.trim(),
    );
    expect(navLinks).toEqual([
      'Dashboard',
      'Product Categories',
      'Products',
      'Inventory',
      'Inquiries',
      'Export Inquiries',
      'Content & Knowledge',
    ]);
    expect(el.querySelector('.admin-name')?.textContent?.trim()).toBe('Root Admin');
    expect(el.querySelector('.topbar-right app-badge')?.textContent?.trim()).toBe('super_admin');
    expect(authService.isAuthenticated()).toBe(true);

    const logoutBtn = el.querySelector('.topbar-right app-button button') as HTMLButtonElement;
    logoutBtn.click();
    fixture.detectChanges();

    expect(authService.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('examine_admin_session')).toBeNull();
  });
});
