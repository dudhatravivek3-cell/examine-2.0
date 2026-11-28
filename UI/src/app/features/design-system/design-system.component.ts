import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

interface ColourSwatch {
  name: string;
  hex: string;
  token: string;
  darkText?: boolean;
}

@Component({
  selector: 'app-design-system',
  standalone: true,
  templateUrl: './design-system.component.html',
  styleUrl: './design-system.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DesignSystemComponent {
  protected readonly dropdownOpen = signal(false);
  protected readonly loadingDemo = signal(false);

  protected readonly brandSwatches: readonly ColourSwatch[] = [
    { name: 'Ocean Navy', hex: '#102A43', token: '--color-ocean-navy' },
    { name: 'Midnight', hex: '#071827', token: '--color-midnight' },
    { name: 'Muted Bronze', hex: '#B68B55', token: '--color-bronze' },
    { name: 'Off-white', hex: '#F5F4F0', token: '--color-off-white', darkText: true },
    { name: 'White', hex: '#FFFFFF', token: '--color-white', darkText: true },
    { name: 'Slate', hex: '#64748B', token: '--color-slate' },
  ];

  protected readonly semanticSwatches: readonly ColourSwatch[] = [
    { name: 'Success', hex: '#1F6E4A', token: '--color-success' },
    { name: 'Warning', hex: '#A16207', token: '--color-warning' },
    { name: 'Error', hex: '#B42318', token: '--color-error' },
    { name: 'Disabled BG', hex: '#E8E6E1', token: '--color-disabled-bg', darkText: true },
  ];

  protected toggleDropdown(): void {
    this.dropdownOpen.update((open) => !open);
  }

  protected toggleLoading(): void {
    this.loadingDemo.update((loading) => !loading);
  }
}
