import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter(routes)],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    }).compileComponents();
  });

  it('should render hero headline, description, CTAs, scroll indicator, and deferred 3D fallback', async () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')?.textContent?.trim()).toBe(
      'Connecting Markets. Moving Opportunities.',
    );
    expect(el.querySelector('.hero-description')?.textContent?.trim().length).toBeGreaterThan(0);

    const links = Array.from(el.querySelectorAll('.hero-actions a')) as HTMLAnchorElement[];
    expect(links.length).toBe(2);
    expect(links[0].textContent?.trim()).toBe('Explore Our Services');
    expect(links[0].getAttribute('href')).toBe('/services');
    expect(links[1].textContent?.trim()).toBe('Explore Products');
    expect(links[1].getAttribute('href')).toBe('/products');

    expect(el.querySelector('.scroll-indicator')).toBeTruthy();
    expect(el.querySelector('.hero-backdrop-placeholder')).toBeTruthy();

    const deferBlocks = await fixture.getDeferBlocks();
    expect(deferBlocks.length).toBe(1);
    await deferBlocks[0].render(DeferBlockState.Complete);
    fixture.detectChanges();

    expect(el.querySelector('app-maritime-scene .static-fallback')).toBeTruthy();
  });
});
