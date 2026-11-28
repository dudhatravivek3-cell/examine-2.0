import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { MainLayoutComponent } from '../main-layout/main-layout.component';
import { FooterComponent } from './footer.component';

describe('FooterComponent & MainLayoutComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FooterComponent, MainLayoutComponent],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('should render brand, grouped navigation, contact placeholders, CTA, and legal links', () => {
    const fixture = TestBed.createComponent(FooterComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.footer-brand')?.textContent).toContain('EXAMINE');
    expect(el.querySelector('.footer-description')?.textContent?.trim().length).toBeGreaterThan(0);

    const headings = Array.from(el.querySelectorAll('.footer-heading')).map((h) =>
      h.textContent?.trim(),
    );
    expect(headings).toEqual(['Products', 'Services', 'Company', 'Contact']);

    const cta = el.querySelector('.footer-cta') as HTMLAnchorElement | null;
    expect(cta?.textContent?.trim()).toBe('Request a Quote');
    expect(cta?.classList.contains('btn--bronze-outline')).toBe(true);

    expect(el.querySelector('.footer-contact-list')?.textContent).toContain('contact@example.com');
    expect(el.querySelector('.footer-copyright')?.textContent).toContain('EXAMINE');
    expect(el.querySelectorAll('.footer-legal-link').length).toBe(2);
  });

  it('should integrate header, main content, and footer in MainLayoutComponent', () => {
    const fixture = TestBed.createComponent(MainLayoutComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('app-header')).toBeTruthy();
    expect(el.querySelector('main#main-content router-outlet')).toBeTruthy();
    expect(el.querySelector('app-footer')).toBeTruthy();
  });
});
