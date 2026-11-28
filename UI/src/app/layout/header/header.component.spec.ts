import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HeaderComponent } from './header.component';
import { routes } from '../../app.routes';

describe('HeaderComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('should render brand, all 7 navigation links, and Request a Quote CTA', () => {
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.brand-name')?.textContent?.trim()).toBe('EXAMINE');

    const desktopLinks = Array.from(el.querySelectorAll('.desktop-nav .nav-link')).map((a) =>
      a.textContent?.trim(),
    );
    expect(desktopLinks).toEqual([
      'Home',
      'Products',
      'Services',
      'About',
      'Global Network',
      'Insights',
      'Contact',
    ]);

    const cta = el.querySelector('.header-cta') as HTMLAnchorElement | null;
    expect(cta?.textContent?.trim()).toBe('Request a Quote');
    expect(cta?.classList.contains('btn--bronze-outline')).toBe(true);
  });

  it('should toggle compact dropdowns for Products and Services', () => {
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const toggles = el.querySelectorAll('.dropdown-chevron-btn');
    expect(toggles.length).toBe(2);

    (toggles[0] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(toggles[0].getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelectorAll('.nav-dropdown.is-open').length).toBe(1);

    (toggles[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(toggles[0].getAttribute('aria-expanded')).toBe('false');
    expect(toggles[1].getAttribute('aria-expanded')).toBe('true');
  });

  it('should toggle mobile menu and set solid header state when open', () => {
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const menuBtn = el.querySelector('.menu-toggle') as HTMLButtonElement;
    const header = el.querySelector('.site-header') as HTMLElement;

    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    expect(header.classList.contains('is-scrolled')).toBe(false);

    menuBtn.click();
    fixture.detectChanges();

    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    expect(header.classList.contains('is-scrolled')).toBe(true);
    expect(el.querySelector('#mobile-primary-nav')?.classList.contains('is-open')).toBe(true);
  });

  it('should keep dropdown open during brief mouseleave so pointer can enter dropdown', async () => {
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const dropdownLi = el.querySelector('.nav-item--has-dropdown') as HTMLLIElement;
    dropdownLi.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(el.querySelector('.nav-dropdown.is-open')).toBeTruthy();

    dropdownLi.dispatchEvent(new Event('mouseleave'));
    fixture.detectChanges();
    expect(el.querySelector('.nav-dropdown.is-open')).toBeTruthy();

    dropdownLi.dispatchEvent(new Event('mouseenter'));
    await new Promise((r) => setTimeout(r, 170));
    fixture.detectChanges();
    expect(el.querySelector('.nav-dropdown.is-open')).toBeTruthy();
  });
});
