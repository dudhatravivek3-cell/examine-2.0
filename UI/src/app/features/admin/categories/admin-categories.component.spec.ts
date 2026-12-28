import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import {
  CATEGORY_MOCK_DELAY_MS,
  ProductCategoryService,
} from '../../../services/product-category.service';
import { AdminCategoriesComponent } from './admin-categories.component';

describe('AdminCategoriesComponent', () => {
  const setup = async (delayMs = 0) => {
    await TestBed.configureTestingModule({
      imports: [AdminCategoriesComponent],
      providers: [{ provide: CATEGORY_MOCK_DELAY_MS, useValue: delayMs }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      service: TestBed.inject(ProductCategoryService),
    };
  };

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('should show loading state initially and then render mock categories', async () => {
    vi.useFakeTimers();
    const { fixture, el } = await setup(150);

    fixture.detectChanges();
    expect(el.querySelector('app-loading')).not.toBeNull();
    expect(el.querySelectorAll('tr.category-row').length).toBe(0);

    await vi.advanceTimersByTimeAsync(150);
    fixture.detectChanges();

    expect(el.querySelector('app-loading')).toBeNull();
    expect(el.querySelectorAll('tr.category-row').length).toBe(5);
    expect(el.textContent).toContain('Agricultural Commodities');
    expect(el.textContent).toContain('Construction Materials');
  });

  it('should filter categories by search query and status and support resetting filters', async () => {
    const { fixture, el } = await setup(0);
    fixture.detectChanges();

    const searchInput = el.querySelector('#category-search') as HTMLInputElement;
    searchInput.value = 'petroleum';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.category-row').length).toBe(1);
    expect(el.querySelector('.category-name')?.textContent?.trim()).toBe('Energy & Fuels');

    const inactiveBtn = Array.from(el.querySelectorAll('.filter-pill')).find((btn) =>
      btn.textContent?.includes('Inactive'),
    ) as HTMLButtonElement;
    inactiveBtn.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.category-row').length).toBe(0);
    expect(el.querySelector('app-empty-state')?.textContent).toContain('No matching categories');

    const resetBtn = el.querySelector('app-empty-state app-button button') as HTMLButtonElement;
    resetBtn.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('tr.category-row').length).toBe(5);
  });

  it('should validate required fields and create a new category', async () => {
    const { fixture, el } = await setup(0);
    fixture.detectChanges();

    const addBtn = el.querySelector('.categories-header-actions app-button button') as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).not.toBeNull();

    const form = el.querySelector('form.category-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const errors = Array.from(el.querySelectorAll('.form-error')).map((e) => e.textContent?.trim());
    expect(errors).toEqual(['Category name is required.', 'Description is required.']);

    const nameInput = el.querySelector('#category-name') as HTMLInputElement;
    const descInput = el.querySelector('#category-description') as HTMLTextAreaElement;
    nameInput.value = 'Marine Equipment';
    nameInput.dispatchEvent(new Event('input'));
    descInput.value = 'Certified vessel hardware and port handling equipment for maritime trade.';
    descInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelectorAll('tr.category-row').length).toBe(6);
    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Category "Marine Equipment" created.',
    );
  });

  it('should reject duplicate category names with an error message in the modal', async () => {
    const { fixture, el } = await setup(0);
    fixture.detectChanges();

    const addBtn = el.querySelector('.categories-header-actions app-button button') as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();

    const nameInput = el.querySelector('#category-name') as HTMLInputElement;
    const descInput = el.querySelector('#category-description') as HTMLTextAreaElement;
    nameInput.value = 'Energy & Fuels';
    nameInput.dispatchEvent(new Event('input'));
    descInput.value = 'Duplicate test description for energy category.';
    descInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = el.querySelector('form.category-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"] [role="alert"]')?.textContent).toContain(
      'already exists',
    );
  });

  it('should edit an existing category and update its listing details', async () => {
    const { fixture, el } = await setup(0);
    fixture.detectChanges();

    const editBtn = el.querySelector(
      'button[aria-label="Edit Agricultural Commodities"]',
    ) as HTMLButtonElement;
    editBtn.click();
    fixture.detectChanges();

    const nameInput = el.querySelector('#category-name') as HTMLInputElement;
    expect(nameInput.value).toBe('Agricultural Commodities');

    nameInput.value = 'Agricultural & Grain Commodities';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = el.querySelector('form.category-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Category "Agricultural & Grain Commodities" updated.',
    );
    expect(el.textContent).toContain('Agricultural & Grain Commodities');
  });

  it('should require confirmation before activating or deactivating a category', async () => {
    const { fixture, el } = await setup(0);
    fixture.detectChanges();

    const deactivateBtn = el.querySelector(
      'button[aria-label="Deactivate Agricultural Commodities"]',
    ) as HTMLButtonElement;
    deactivateBtn.click();
    fixture.detectChanges();

    const confirmDialog = el.querySelector('[role="alertdialog"]');
    expect(confirmDialog).not.toBeNull();
    expect(confirmDialog?.textContent).toContain('Deactivate Category');

    const confirmBtn = Array.from(confirmDialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm Deactivate'),
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('[role="alertdialog"]')).toBeNull();
    expect(el.querySelector('.status-banner--success')?.textContent).toContain(
      'Category "Agricultural Commodities" deactivated.',
    );
    expect(
      el.querySelector('button[aria-label="Activate Agricultural Commodities"]'),
    ).not.toBeNull();
  });

  it('should show error state when loading fails and recover on retry', async () => {
    const { fixture, el, service } = await setup(0);
    const spy = vi
      .spyOn(service, 'getCategories')
      .mockReturnValueOnce(throwError(() => new Error('Simulated load failure.')))
      .mockReturnValueOnce(
        of([
          {
            id: 'cat-1',
            name: 'Recovered Category',
            description: 'Loaded after retry.',
            status: 'active',
            updatedAt: '2026-12-28',
          },
        ]),
      );

    fixture.detectChanges();

    expect(el.querySelector('.error-state')?.textContent).toContain('Simulated load failure.');

    const retryBtn = el.querySelector('.error-state-actions app-button button') as HTMLButtonElement;
    retryBtn.click();
    fixture.detectChanges();

    expect(spy).toHaveBeenCalledTimes(2);
    expect(el.querySelector('.error-state')).toBeNull();
    expect(el.querySelectorAll('tr.category-row').length).toBe(1);
    expect(el.textContent).toContain('Recovered Category');
  });
});
