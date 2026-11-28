import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { PRIMARY_NAV_ITEMS } from '../../core/config/navigation.config';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly navItems = PRIMARY_NAV_ITEMS;
  protected readonly isScrolled = signal(false);
  protected readonly mobileMenuOpen = signal(false);
  protected readonly openDropdown = signal<string | null>(null);
  protected readonly openMobileGroup = signal<string | null>(null);

  private closeDropdownTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.updateScrollState();
    this.destroyRef.onDestroy(() => this.clearCloseTimer());

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.closeAllMenus();
      });
  }

  @HostListener('window:scroll')
  protected onWindowScroll(): void {
    this.updateScrollState();
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (target && !this.elementRef.nativeElement.contains(target)) {
      this.openDropdown.set(null);
      this.mobileMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeAllMenus();
  }

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
    if (!this.mobileMenuOpen()) {
      this.openMobileGroup.set(null);
    }
  }

  protected toggleDesktopDropdown(label: string, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.clearCloseTimer();
    this.openDropdown.update((current) => (current === label ? null : label));
  }

  protected openDesktopDropdown(label: string): void {
    this.clearCloseTimer();
    this.openDropdown.set(label);
  }

  protected closeDesktopDropdown(label: string): void {
    this.clearCloseTimer();
    this.closeDropdownTimer = setTimeout(() => {
      if (this.openDropdown() === label) {
        this.openDropdown.set(null);
      }
    }, 150);
  }

  protected toggleMobileGroup(label: string): void {
    this.openMobileGroup.update((current) => (current === label ? null : label));
  }

  protected closeAllMenus(): void {
    this.clearCloseTimer();
    this.mobileMenuOpen.set(false);
    this.openDropdown.set(null);
    this.openMobileGroup.set(null);
  }

  private clearCloseTimer(): void {
    if (this.closeDropdownTimer !== null) {
      clearTimeout(this.closeDropdownTimer);
      this.closeDropdownTimer = null;
    }
  }

  private updateScrollState(): void {
    const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.isScrolled.set(scrollY > 16);
  }
}
