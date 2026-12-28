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
import { ProductCategory } from '../../../models/product-category.model';
import {
  Product,
  ProductStatus,
  ProductStatusFilter,
} from '../../../models/product.model';
import { ProductCategoryService } from '../../../services/product-category.service';
import { ProductService } from '../../../services/product.service';
import {
  BadgeComponent,
  BadgeVariant,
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
  selector: 'app-admin-products',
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
  templateUrl: './admin-products.component.html',
  styleUrl: './admin-products.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminProductsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(ProductCategoryService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly products = signal<readonly Product[]>([]);
  protected readonly activeCategories = signal<readonly ProductCategory[]>([]);

  protected readonly loadingProducts = signal(true);
  protected readonly loadingCategories = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly categoriesError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly categoryFilter = signal('all');
  protected readonly statusFilter = signal<ProductStatusFilter>('all');

  protected readonly formModalOpen = signal(false);
  protected readonly editingProduct = signal<Product | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly pendingStatusChange = signal<{
    product: Product;
    nextStatus: ProductStatus;
  } | null>(null);
  protected readonly toggling = signal(false);

  protected readonly productForm = this.fb.nonNullable.group({
    name: ['', [trimmedTextValidator(2), Validators.maxLength(100)]],
    categoryId: ['', [Validators.required]],
    shortDescription: ['', [trimmedTextValidator(5), Validators.maxLength(220)]],
    detailedDescription: ['', [trimmedTextValidator(10), Validators.maxLength(2000)]],
    status: ['draft' as ProductStatus, [Validators.required]],
  });

  protected readonly totalCount = computed(() => this.products().length);
  protected readonly publishedCount = computed(
    () => this.products().filter((item) => item.status === 'published').length,
  );
  protected readonly draftCount = computed(
    () => this.products().filter((item) => item.status === 'draft').length,
  );
  protected readonly archivedCount = computed(
    () => this.products().filter((item) => item.status === 'archived').length,
  );

  protected readonly filteredProducts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    const categoryId = this.categoryFilter();
    const selectedCategory = this.activeCategories().find((cat) => cat.id === categoryId);

    return this.products().filter((item) => {
      if (status !== 'all' && item.status !== status) {
        return false;
      }

      if (categoryId !== 'all') {
        const matchesId = item.categoryId === categoryId;
        const matchesName =
          selectedCategory !== undefined &&
          item.categoryName.toLowerCase() === selectedCategory.name.toLowerCase();
        if (!matchesId && !matchesName) {
          return false;
        }
      }

      if (!query) {
        return true;
      }

      return (
        item.name.toLowerCase().includes(query) ||
        item.categoryName.toLowerCase().includes(query) ||
        item.shortDescription.toLowerCase().includes(query)
      );
    });
  });

  protected readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.categoryFilter() !== 'all' ||
      this.statusFilter() !== 'all',
  );

  ngOnInit(): void {
    this.loadProducts();
    this.loadActiveCategories();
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

  protected loadProducts(simulateError = false): void {
    this.loadingProducts.set(true);
    this.loadError.set(null);

    this.productService
      .getProducts(simulateError)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingProducts.set(false)),
      )
      .subscribe({
        next: (items) => {
          this.products.set(items);
        },
        error: (err: unknown) => {
          this.loadError.set(this.extractErrorMessage(err));
        },
      });
  }

  protected loadActiveCategories(): void {
    this.loadingCategories.set(true);
    this.categoriesError.set(null);

    this.categoryService
      .getCategories({ status: 'active', page: 1, limit: 100 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingCategories.set(false)),
      )
      .subscribe({
        next: (result) => {
          const activeOnly = result.categories.filter((cat) => cat.isActive);
          this.activeCategories.set(activeOnly);
        },
        error: (err: unknown) => {
          this.categoriesError.set(this.categoryService.extractErrorMessage(err));
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected onCategoryFilterChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.categoryFilter.set(select.value || 'all');
  }

  protected setStatusFilter(filter: ProductStatusFilter): void {
    this.statusFilter.set(filter);
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.categoryFilter.set('all');
    this.statusFilter.set('all');
  }

  protected dismissConfirmation(): void {
    this.confirmationMessage.set(null);
  }

  protected dismissActionError(): void {
    this.actionError.set(null);
  }

  protected openCreateModal(): void {
    this.editingProduct.set(null);
    this.formError.set(null);
    this.productForm.reset({
      name: '',
      categoryId: '',
      shortDescription: '',
      detailedDescription: '',
      status: 'draft',
    });
    this.productForm.markAsPristine();
    this.productForm.markAsUntouched();
    this.formModalOpen.set(true);
  }

  protected openEditModal(product: Product): void {
    this.editingProduct.set(product);
    this.formError.set(null);

    const matchedCategory = this.activeCategories().find(
      (cat) =>
        cat.id === product.categoryId ||
        cat.name.toLowerCase() === product.categoryName.toLowerCase(),
    );

    this.productForm.reset({
      name: product.name,
      categoryId: matchedCategory?.id ?? '',
      shortDescription: product.shortDescription,
      detailedDescription: product.detailedDescription,
      status: product.status,
    });
    this.productForm.markAsPristine();
    this.productForm.markAsUntouched();
    this.formModalOpen.set(true);
  }

  protected closeFormModal(): void {
    if (this.saving()) {
      return;
    }
    this.formModalOpen.set(false);
    this.editingProduct.set(null);
    this.formError.set(null);
  }

  protected submitProductForm(): void {
    this.formError.set(null);

    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const raw = this.productForm.getRawValue();
    const selectedCategory = this.activeCategories().find((cat) => cat.id === raw.categoryId);
    if (!selectedCategory) {
      this.productForm.controls.categoryId.markAsTouched();
      this.formError.set('Please select an active product category.');
      return;
    }

    const editing = this.editingProduct();
    this.saving.set(true);

    const payload = {
      name: raw.name,
      categoryId: selectedCategory.id,
      categoryName: selectedCategory.name,
      shortDescription: raw.shortDescription,
      detailedDescription: raw.detailedDescription,
      status: raw.status,
    };

    const request$ = editing
      ? this.productService.updateProduct(editing.id, payload)
      : this.productService.createProduct(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (saved) => {
          this.products.update((current) =>
            editing
              ? current.map((item) => (item.id === saved.id ? saved : item))
              : [saved, ...current],
          );
          this.formModalOpen.set(false);
          this.editingProduct.set(null);
          this.actionError.set(null);
          this.confirmationMessage.set(
            editing ? `Product "${saved.name}" updated.` : `Product "${saved.name}" created.`,
          );
        },
        error: (err: unknown) => {
          this.formError.set(this.extractErrorMessage(err));
        },
      });
  }

  protected requestStatusChange(product: Product): void {
    const nextStatus: ProductStatus = product.status === 'archived' ? 'published' : 'archived';
    this.actionError.set(null);
    this.pendingStatusChange.set({ product, nextStatus });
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

    this.productService
      .setProductStatus(pending.product.id, pending.nextStatus)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.toggling.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.products.update((current) =>
            current.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.pendingStatusChange.set(null);
          this.confirmationMessage.set(
            `Product "${updated.name}" status changed to ${this.statusLabel(updated.status)}.`,
          );
        },
        error: (err: unknown) => {
          this.pendingStatusChange.set(null);
          this.actionError.set(this.extractErrorMessage(err));
        },
      });
  }

  protected statusBadgeVariant(status: ProductStatus): BadgeVariant {
    if (status === 'published') {
      return 'success';
    }
    if (status === 'draft') {
      return 'bronze';
    }
    return 'neutral';
  }

  protected statusLabel(status: ProductStatus): string {
    if (status === 'published') {
      return 'Published';
    }
    if (status === 'draft') {
      return 'Draft';
    }
    return 'Archived';
  }

  protected getNameError(): string {
    const ctrl = this.productForm.controls.name;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Product name is required.';
    }
    if (ctrl.hasError('minlength')) {
      return 'Product name must be at least 2 characters.';
    }
    if (ctrl.hasError('maxlength')) {
      return 'Product name cannot exceed 100 characters.';
    }
    return '';
  }

  protected getCategoryError(): string {
    const ctrl = this.productForm.controls.categoryId;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Active category selection is required.';
    }
    return '';
  }

  protected getShortDescriptionError(): string {
    const ctrl = this.productForm.controls.shortDescription;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Short description is required.';
    }
    if (ctrl.hasError('minlength')) {
      return 'Short description must be at least 5 characters.';
    }
    if (ctrl.hasError('maxlength')) {
      return 'Short description cannot exceed 220 characters.';
    }
    return '';
  }

  protected getDetailedDescriptionError(): string {
    const ctrl = this.productForm.controls.detailedDescription;
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      return 'Detailed description is required.';
    }
    if (ctrl.hasError('minlength')) {
      return 'Detailed description must be at least 10 characters.';
    }
    if (ctrl.hasError('maxlength')) {
      return 'Detailed description cannot exceed 2000 characters.';
    }
    return '';
  }

  protected getShortDescHelpText(): string {
    return `${this.productForm.controls.shortDescription.value.trim().length}/220 characters`;
  }

  protected getDetailedDescHelpText(): string {
    return `${this.productForm.controls.detailedDescription.value.trim().length}/2000 characters`;
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof Error && err.message.trim()) {
      return err.message;
    }
    return 'Unable to complete product operation. Please try again.';
  }
}
