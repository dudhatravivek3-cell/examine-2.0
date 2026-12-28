import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import {
  CategoryStatus,
  CategoryStatusFilter,
  ProductCategory,
} from '../../../models/product-category.model';
import { ProductCategoryService } from '../../../services/product-category.service';
import {
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
  FormFieldComponent,
  LoadingComponent,
} from '../../../shared';

function trimmedTextValidator(minLength: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value : '';
    const trimmed = raw.trim();

    if (trimmed.length === 0) {
      return { required: true };
    }

    if (trimmed.length < minLength) {
      return {
        minlength: {
          requiredLength: minLength,
          actualLength: trimmed.length,
        },
      };
    }

    return null;
  };
}

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    CardComponent,
    BadgeComponent,
    ButtonComponent,
    FormFieldComponent,
    LoadingComponent,
    EmptyStateComponent,
  ],
  templateUrl: './admin-categories.component.html',
  styleUrl: './admin-categories.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCategoriesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly categoryService = inject(ProductCategoryService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly categories = signal<ProductCategory[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<CategoryStatusFilter>('all');

  protected readonly formModalOpen = signal(false);
  protected readonly editingCategory = signal<ProductCategory | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly pendingStatusChange = signal<{
    category: ProductCategory;
    nextStatus: CategoryStatus;
  } | null>(null);
  protected readonly toggling = signal(false);

  protected readonly categoryForm = this.fb.nonNullable.group({
    name: ['', [trimmedTextValidator(2), Validators.maxLength(80)]],
    description: ['', [trimmedTextValidator(5), Validators.maxLength(300)]],
    status: ['active' as CategoryStatus, [Validators.required]],
  });

  protected readonly totalCount = computed(() => this.categories().length);
  protected readonly activeCount = computed(
    () => this.categories().filter((item) => item.status === 'active').length,
  );
  protected readonly inactiveCount = computed(
    () => this.categories().filter((item) => item.status === 'inactive').length,
  );

  protected readonly filteredCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const filter = this.statusFilter();

    return this.categories().filter((item) => {
      if (filter !== 'all' && item.status !== filter) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
      );
    });
  });

  protected readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.statusFilter() !== 'all',
  );

  ngOnInit(): void {
    this.loadCategories();
  }

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    if (this.pendingStatusChange() && !this.toggling()) {
      this.cancelStatusChange();
      return;
    }

    if (this.formModalOpen() && !this.saving()) {
      this.closeFormModal();
    }
  }

  protected loadCategories(simulateError = false): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.categoryService
      .getCategories(simulateError)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (items) => {
          this.categories.set(items);
        },
        error: (err: unknown) => {
          this.loadError.set(this.extractErrorMessage(err));
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected setStatusFilter(filter: CategoryStatusFilter): void {
    this.statusFilter.set(filter);
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
  }

  protected dismissConfirmation(): void {
    this.confirmationMessage.set(null);
  }

  protected dismissActionError(): void {
    this.actionError.set(null);
  }

  protected openCreateModal(): void {
    this.editingCategory.set(null);
    this.formError.set(null);
    this.categoryForm.reset({
      name: '',
      description: '',
      status: 'active',
    });
    this.categoryForm.markAsPristine();
    this.categoryForm.markAsUntouched();
    this.formModalOpen.set(true);
  }

  protected openEditModal(category: ProductCategory): void {
    this.editingCategory.set(category);
    this.formError.set(null);
    this.categoryForm.reset({
      name: category.name,
      description: category.description,
      status: category.status,
    });
    this.categoryForm.markAsPristine();
    this.categoryForm.markAsUntouched();
    this.formModalOpen.set(true);
  }

  protected closeFormModal(): void {
    if (this.saving()) {
      return;
    }
    this.formModalOpen.set(false);
    this.editingCategory.set(null);
    this.formError.set(null);
  }

  protected submitCategoryForm(): void {
    this.formError.set(null);

    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      return;
    }

    const payload = this.categoryForm.getRawValue();
    const editing = this.editingCategory();
    this.saving.set(true);

    const request$ = editing
      ? this.categoryService.updateCategory(editing.id, payload)
      : this.categoryService.createCategory(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (saved) => {
          this.categories.update((current) =>
            editing
              ? current.map((item) => (item.id === saved.id ? saved : item))
              : [saved, ...current],
          );
          this.formModalOpen.set(false);
          this.editingCategory.set(null);
          this.actionError.set(null);
          this.confirmationMessage.set(
            editing
              ? `Category "${saved.name}" updated.`
              : `Category "${saved.name}" created.`,
          );
        },
        error: (err: unknown) => {
          this.formError.set(this.extractErrorMessage(err));
        },
      });
  }

  protected requestStatusChange(category: ProductCategory): void {
    const nextStatus: CategoryStatus = category.status === 'active' ? 'inactive' : 'active';
    this.actionError.set(null);
    this.pendingStatusChange.set({ category, nextStatus });
  }

  protected cancelStatusChange(): void {
    if (this.toggling()) {
      return;
    }
    this.pendingStatusChange.set(null);
  }

  protected confirmStatusChange(): void {
    const pending = this.pendingStatusChange();
    if (!pending) {
      return;
    }

    this.toggling.set(true);
    this.actionError.set(null);

    this.categoryService
      .setCategoryStatus(pending.category.id, pending.nextStatus)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.toggling.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.categories.update((current) =>
            current.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.pendingStatusChange.set(null);
          const actionLabel = updated.status === 'active' ? 'activated' : 'deactivated';
          this.confirmationMessage.set(`Category "${updated.name}" ${actionLabel}.`);
        },
        error: (err: unknown) => {
          this.pendingStatusChange.set(null);
          this.actionError.set(this.extractErrorMessage(err));
        },
      });
  }

  protected getNameError(): string {
    const ctrl = this.categoryForm.controls.name;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Category name is required.';
    }
    if (ctrl.hasError('minlength')) {
      return 'Category name must be at least 2 characters.';
    }
    if (ctrl.hasError('maxlength')) {
      return 'Category name cannot exceed 80 characters.';
    }
    return '';
  }

  protected getDescriptionError(): string {
    const ctrl = this.categoryForm.controls.description;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Description is required.';
    }
    if (ctrl.hasError('minlength')) {
      return 'Description must be at least 5 characters.';
    }
    if (ctrl.hasError('maxlength')) {
      return 'Description cannot exceed 300 characters.';
    }
    return '';
  }

  protected getDescriptionHelpText(): string {
    const length = this.categoryForm.controls.description.value.trim().length;
    return `${length}/300 characters`;
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof Error && err.message.trim()) {
      return err.message;
    }
    return 'Unable to complete category operation. Please try again.';
  }
}
