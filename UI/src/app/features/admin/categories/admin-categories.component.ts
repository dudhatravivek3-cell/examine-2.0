import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  InjectionToken,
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
import { catchError, debounceTime, EMPTY, finalize, Subject, switchMap } from 'rxjs';
import {
  CategoryPaginationMeta,
  CategoryStatus,
  CategoryStatusFilter,
  ListCategoriesParams,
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
import { autoDismissSignal } from '../../../shared/utils/auto-dismiss';

export const CATEGORY_SEARCH_DEBOUNCE_MS = new InjectionToken<number>(
  'CATEGORY_SEARCH_DEBOUNCE_MS',
  {
    providedIn: 'root',
    factory: () => 250,
  },
);

const DEFAULT_META: CategoryPaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
  status: 'all',
  search: '',
};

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
  private readonly searchDebounceMs = inject(CATEGORY_SEARCH_DEBOUNCE_MS);

  private readonly loadTrigger$ = new Subject<ListCategoriesParams>();
  private readonly searchInput$ = new Subject<string>();

  protected readonly categories = signal<readonly ProductCategory[]>([]);
  protected readonly paginationMeta = signal<CategoryPaginationMeta>(DEFAULT_META);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<CategoryStatusFilter>('all');
  protected readonly page = signal(1);
  protected readonly limit = signal(10);

  protected readonly formModalOpen = signal(false);
  protected readonly editingCategory = signal<ProductCategory | null>(null);
  protected readonly loadingDetails = signal(false);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly pendingStatusChange = signal<{
    category: ProductCategory;
    nextStatus: CategoryStatus;
  } | null>(null);
  protected readonly toggling = signal(false);

  protected readonly categoryForm = this.fb.nonNullable.group({
    name: ['', [trimmedTextValidator(2), Validators.maxLength(80)]],
    description: ['', [trimmedTextValidator(5), Validators.maxLength(500)]],
    status: ['active' as CategoryStatus, [Validators.required]],
  });

  protected readonly totalCount = computed(() => this.paginationMeta().total);
  protected readonly currentPage = computed(() => this.paginationMeta().page);
  protected readonly totalPages = computed(() => this.paginationMeta().totalPages);
  protected readonly hasNextPage = computed(() => this.paginationMeta().hasNextPage);
  protected readonly hasPrevPage = computed(() => this.paginationMeta().hasPrevPage);

  protected readonly pageRangeLabel = computed(() => {
    const meta = this.paginationMeta();
    if (meta.total === 0) {
      return '0 categories';
    }
    const start = (meta.page - 1) * meta.limit + 1;
    const end = Math.min(meta.page * meta.limit, meta.total);
    return `Showing ${start}-${end} of ${meta.total}`;
  });

  protected readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.statusFilter() !== 'all',
  );

  constructor() {
    autoDismissSignal(this.confirmationMessage);
    this.loadTrigger$
      .pipe(
        switchMap((params) => {
          this.loading.set(true);
          this.loadError.set(null);

          return this.categoryService.getCategories(params).pipe(
            catchError((err: unknown) => {
              this.loadError.set(this.categoryService.extractErrorMessage(err));
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if (result.meta.totalPages > 0 && result.meta.page > result.meta.totalPages) {
          this.page.set(result.meta.totalPages);
          this.triggerLoad();
          return;
        }
        this.categories.set(result.categories);
        this.paginationMeta.set(result.meta);
      });

    this.searchInput$
      .pipe(
        this.searchDebounceMs > 0 ? debounceTime(this.searchDebounceMs) : (source) => source,
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((value) => {
        this.searchQuery.set(value);
        this.page.set(1);
        this.triggerLoad();
      });
  }

  ngOnInit(): void {
    this.triggerLoad();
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

  protected loadCategories(): void {
    this.triggerLoad();
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
    this.searchInput$.next(input.value);
  }

  protected setStatusFilter(filter: CategoryStatusFilter): void {
    if (this.statusFilter() === filter) {
      return;
    }
    this.statusFilter.set(filter);
    this.page.set(1);
    this.triggerLoad();
  }

  protected onPageSizeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const nextLimit = Number(select.value);
    if (!Number.isFinite(nextLimit) || nextLimit <= 0) {
      return;
    }
    this.limit.set(nextLimit);
    this.page.set(1);
    this.triggerLoad();
  }

  protected goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage === this.page()) {
      return;
    }
    this.page.set(nextPage);
    this.triggerLoad();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.page.set(1);
    this.triggerLoad();
  }

  protected dismissConfirmation(): void {
    this.confirmationMessage.set(null);
  }

  protected dismissActionError(): void {
    this.actionError.set(null);
  }

  protected openCreateModal(): void {
    this.editingCategory.set(null);
    this.loadingDetails.set(false);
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
    this.loadingDetails.set(true);
    this.categoryForm.reset({
      name: category.name,
      description: category.description,
      status: category.status,
    });
    this.categoryForm.markAsPristine();
    this.categoryForm.markAsUntouched();
    this.formModalOpen.set(true);

    this.categoryService
      .getCategoryById(category.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDetails.set(false)),
      )
      .subscribe({
        next: (freshCategory) => {
          if (this.editingCategory()?.id !== freshCategory.id || !this.formModalOpen()) {
            return;
          }
          this.editingCategory.set(freshCategory);
          if (!this.categoryForm.dirty) {
            this.categoryForm.reset({
              name: freshCategory.name,
              description: freshCategory.description,
              status: freshCategory.status,
            });
          }
        },
        error: (err: unknown) => {
          if (this.formModalOpen() && this.editingCategory()?.id === category.id) {
            this.formError.set(this.categoryService.extractErrorMessage(err));
          }
        },
      });
  }

  protected closeFormModal(): void {
    if (this.saving()) {
      return;
    }
    this.formModalOpen.set(false);
    this.editingCategory.set(null);
    this.loadingDetails.set(false);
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
          this.formModalOpen.set(false);
          this.editingCategory.set(null);
          this.actionError.set(null);
          this.confirmationMessage.set(
            editing
              ? `Category "${saved.name}" updated.`
              : `Category "${saved.name}" created.`,
          );

          if (!editing) {
            this.page.set(1);
          }
          this.triggerLoad();
        },
        error: (err: unknown) => {
          this.formError.set(this.categoryService.extractErrorMessage(err));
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
          this.pendingStatusChange.set(null);
          const actionLabel = updated.status === 'active' ? 'activated' : 'deactivated';
          this.confirmationMessage.set(`Category "${updated.name}" ${actionLabel}.`);
          this.triggerLoad();
        },
        error: (err: unknown) => {
          this.pendingStatusChange.set(null);
          this.actionError.set(this.categoryService.extractErrorMessage(err));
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
      return 'Description cannot exceed 500 characters.';
    }
    return '';
  }

  protected getDescriptionHelpText(): string {
    const length = this.categoryForm.controls.description.value.trim().length;
    return `${length}/500 characters`;
  }

  private triggerLoad(): void {
    this.loadTrigger$.next({
      search: this.searchQuery().trim(),
      status: this.statusFilter(),
      page: this.page(),
      limit: this.limit(),
    });
  }
}
