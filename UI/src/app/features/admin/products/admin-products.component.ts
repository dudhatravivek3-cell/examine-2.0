import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  InjectionToken,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { catchError, debounceTime, EMPTY, finalize, Subject, switchMap } from 'rxjs';
import { ProductCategory } from '../../../models/product-category.model';
import {
  DocumentVisibility,
  ListProductsParams,
  Product,
  ProductMediaItem,
  ProductPaginationMeta,
  ProductSpecification,
  ProductStatus,
  ProductStatusFilter,
  SpecificationFieldType,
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
import { autoDismissSignal } from '../../../shared/utils/auto-dismiss';

export const PRODUCT_SEARCH_DEBOUNCE_MS = new InjectionToken<number>(
  'PRODUCT_SEARCH_DEBOUNCE_MS',
  {
    providedIn: 'root',
    factory: () => 250,
  },
);

const DEFAULT_META: ProductPaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
  status: 'all',
  categoryId: '',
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
export class AdminProductsComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(ProductCategoryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchDebounceMs = inject(PRODUCT_SEARCH_DEBOUNCE_MS);

  private readonly loadTrigger$ = new Subject<ListProductsParams>();
  private readonly searchInput$ = new Subject<string>();

  protected readonly products = signal<readonly Product[]>([]);
  protected readonly paginationMeta = signal<ProductPaginationMeta>(DEFAULT_META);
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
  protected readonly page = signal(1);
  protected readonly limit = signal(10);

  protected readonly formModalOpen = signal(false);
  protected readonly editingProduct = signal<Product | null>(null);
  protected readonly loadingDetails = signal(false);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly uploadedImages = signal<ProductMediaItem[]>([]);
  protected readonly uploadedDocuments = signal<ProductMediaItem[]>([]);
  protected readonly uploadingImage = signal(false);
  protected readonly uploadingDocument = signal(false);
  protected readonly newDocumentVisibility = signal<DocumentVisibility>('private');
  protected readonly uploadError = signal<string | null>(null);

  protected readonly previewMedia = signal<{
    title: string;
    category: 'images' | 'documents';
    mimeType: string;
    objectUrl: string;
  } | null>(null);
  protected readonly loadingPreview = signal(false);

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
    availableOnRequest: [false],
    specifications: this.fb.array<FormGroup>([]),
  });

  protected readonly totalCount = computed(() => this.paginationMeta().total);
  protected readonly currentPage = computed(() => this.paginationMeta().page);
  protected readonly totalPages = computed(() => this.paginationMeta().totalPages);
  protected readonly hasNextPage = computed(() => this.paginationMeta().hasNextPage);
  protected readonly hasPrevPage = computed(() => this.paginationMeta().hasPrevPage);

  protected readonly pageRangeLabel = computed(() => {
    const meta = this.paginationMeta();
    if (meta.total === 0) {
      return '0 products';
    }
    const start = (meta.page - 1) * meta.limit + 1;
    const end = Math.min(meta.page * meta.limit, meta.total);
    return `Showing ${start}-${end} of ${meta.total}`;
  });

  protected readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.categoryFilter() !== 'all' ||
      this.statusFilter() !== 'all',
  );

  constructor() {
    autoDismissSignal(this.confirmationMessage);
    this.loadTrigger$
      .pipe(
        switchMap((params) => {
          this.loadingProducts.set(true);
          this.loadError.set(null);

          return this.productService.getProducts(params).pipe(
            catchError((err: unknown) => {
              this.loadError.set(this.productService.extractErrorMessage(err));
              return EMPTY;
            }),
            finalize(() => this.loadingProducts.set(false)),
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
        this.products.set(result.products);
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

  get specificationsArray(): FormArray<FormGroup> {
    return this.productForm.controls.specifications;
  }

  ngOnInit(): void {
    this.triggerLoad();
    this.loadActiveCategories();
  }

  ngOnDestroy(): void {
    this.closePreview();
  }

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    if (this.previewMedia()) {
      this.closePreview();
      return;
    }

    if (this.pendingStatusChange() && !this.toggling()) {
      this.cancelStatusChange();
      return;
    }

    if (this.formModalOpen() && !this.saving()) {
      this.closeFormModal();
    }
  }

  protected loadProducts(): void {
    this.triggerLoad();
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
          this.activeCategories.set(result.categories.filter((cat) => cat.isActive));
        },
        error: (err: unknown) => {
          this.categoriesError.set(this.categoryService.extractErrorMessage(err));
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
    this.searchInput$.next(input.value);
  }

  protected onCategoryFilterChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.categoryFilter.set(select.value || 'all');
    this.page.set(1);
    this.triggerLoad();
  }

  protected setStatusFilter(filter: ProductStatusFilter): void {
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
    this.categoryFilter.set('all');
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
    this.editingProduct.set(null);
    this.loadingDetails.set(false);
    this.formError.set(null);
    this.uploadError.set(null);
    this.uploadedImages.set([]);
    this.uploadedDocuments.set([]);
    this.specificationsArray.clear();
    this.productForm.reset({
      name: '',
      categoryId: '',
      shortDescription: '',
      detailedDescription: '',
      status: 'draft',
      availableOnRequest: false,
    });
    this.productForm.markAsPristine();
    this.productForm.markAsUntouched();
    this.formModalOpen.set(true);
  }

  protected openEditModal(product: Product): void {
    this.editingProduct.set(product);
    this.loadingDetails.set(true);
    this.formError.set(null);
    this.uploadError.set(null);
    this.applyProductToForm(product);
    this.formModalOpen.set(true);

    this.productService
      .getProductById(product.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDetails.set(false)),
      )
      .subscribe({
        next: (fresh) => {
          if (this.editingProduct()?.id !== fresh.id || !this.formModalOpen()) {
            return;
          }
          this.editingProduct.set(fresh);
          if (!this.productForm.dirty) {
            this.applyProductToForm(fresh);
          }
        },
        error: (err: unknown) => {
          if (this.formModalOpen() && this.editingProduct()?.id === product.id) {
            this.formError.set(this.productService.extractErrorMessage(err));
          }
        },
      });
  }

  protected closeFormModal(): void {
    if (this.saving()) {
      return;
    }
    this.formModalOpen.set(false);
    this.editingProduct.set(null);
    this.loadingDetails.set(false);
    this.formError.set(null);
    this.uploadError.set(null);
  }

  protected addSpecificationRow(spec?: ProductSpecification): void {
    const nextOrder = spec?.displayOrder ?? this.specificationsArray.length + 1;
    const row = this.fb.nonNullable.group({
      key: [spec?.key ?? ''],
      label: [spec?.label ?? '', [trimmedTextValidator(1), Validators.maxLength(80)]],
      fieldType: [(spec?.fieldType ?? 'text') as SpecificationFieldType, [Validators.required]],
      unit: [spec?.unit ?? '', [Validators.maxLength(30)]],
      required: [spec?.required ?? false],
      displayOrder: [nextOrder, [Validators.required, Validators.min(0)]],
      optionsText: [(spec?.options ?? []).join(', ')],
      valueText: [
        spec?.value === undefined || spec?.value === null ? '' : String(spec.value),
      ],
    });
    this.specificationsArray.push(row);
    this.productForm.markAsDirty();
  }

  protected removeSpecificationRow(index: number): void {
    this.specificationsArray.removeAt(index);
    this.productForm.markAsDirty();
  }

  protected onMediaSelected(event: Event, category: 'images' | 'documents'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }

    this.uploadError.set(null);
    if (category === 'images') {
      this.uploadingImage.set(true);
    } else {
      this.uploadingDocument.set(true);
    }

    const upload$ =
      category === 'images'
        ? this.productService.uploadImage(file)
        : this.productService.uploadDocument(file);

    upload$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (category === 'images') {
            this.uploadingImage.set(false);
          } else {
            this.uploadingDocument.set(false);
          }
        }),
      )
      .subscribe({
        next: (metadata) => {
          const item: ProductMediaItem = {
            fileId: metadata.fileId,
            category: metadata.category,
            title: file.name.slice(0, 120),
            mimeType: metadata.mimeType,
            sizeBytes: metadata.sizeBytes,
            storedAt: metadata.storedAt,
            displayOrder:
              category === 'images'
                ? this.uploadedImages().length
                : this.uploadedDocuments().length,
            ...(category === 'documents'
              ? { visibility: this.newDocumentVisibility() }
              : {}),
          };

          if (category === 'images') {
            this.uploadedImages.update((list) => [...list, item]);
          } else {
            this.uploadedDocuments.update((list) => [...list, item]);
          }
        },
        error: (err: unknown) => {
          this.uploadError.set(this.productService.extractErrorMessage(err));
        },
      });
  }

  protected updateMediaTitle(
    category: 'images' | 'documents',
    index: number,
    event: Event,
  ): void {
    const title = (event.target as HTMLInputElement).value;
    const updater = (list: ProductMediaItem[]) =>
      list.map((item, i) => (i === index ? { ...item, title } : item));

    if (category === 'images') {
      this.uploadedImages.update(updater);
    } else {
      this.uploadedDocuments.update(updater);
    }
  }

  protected onNewDocumentVisibilityChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.newDocumentVisibility.set(value === 'public' ? 'public' : 'private');
  }

  protected updateDocumentVisibility(index: number, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const visibility: DocumentVisibility = value === 'public' ? 'public' : 'private';
    this.uploadedDocuments.update((list) =>
      list.map((item, i) => (i === index ? { ...item, visibility } : item)),
    );
  }

  protected removeMedia(category: 'images' | 'documents', index: number): void {
    if (category === 'images') {
      this.uploadedImages.update((list) => list.filter((_, i) => i !== index));
    } else {
      this.uploadedDocuments.update((list) => list.filter((_, i) => i !== index));
    }
  }

  protected openPrivateMedia(item: ProductMediaItem): void {
    this.uploadError.set(null);
    this.loadingPreview.set(true);

    this.productService
      .fetchPrivateFile(item.category, item.fileId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingPreview.set(false)),
      )
      .subscribe({
        next: (blob) => {
          this.closePreview();
          const objectUrl = URL.createObjectURL(blob);
          this.previewMedia.set({
            title: item.title || item.fileId,
            category: item.category,
            mimeType: item.mimeType,
            objectUrl,
          });
        },
        error: (err: unknown) => {
          this.uploadError.set(this.productService.extractErrorMessage(err));
        },
      });
  }

  protected closePreview(): void {
    const current = this.previewMedia();
    if (current && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(current.objectUrl);
    }
    this.previewMedia.set(null);
  }

  protected submitProductForm(): void {
    this.formError.set(null);

    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const specsResult = this.buildSpecificationsPayload();
    if (specsResult.error) {
      this.formError.set(specsResult.error);
      return;
    }

    const raw = this.productForm.getRawValue();
    const editing = this.editingProduct();
    this.saving.set(true);

    const payload = {
      name: raw.name.trim(),
      categoryId: raw.categoryId,
      shortDescription: raw.shortDescription.trim(),
      detailedDescription: raw.detailedDescription.trim(),
      status: raw.status,
      availableOnRequest: raw.availableOnRequest,
      specifications: specsResult.items,
      images: this.uploadedImages().map((img, index) => ({ ...img, displayOrder: index })),
      documents: this.uploadedDocuments().map((doc, index) => ({ ...doc, displayOrder: index })),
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
          this.formModalOpen.set(false);
          this.editingProduct.set(null);
          this.actionError.set(null);
          this.confirmationMessage.set(
            editing ? `Product "${saved.name}" updated.` : `Product "${saved.name}" created.`,
          );
          if (!editing) {
            this.page.set(1);
          }
          this.triggerLoad();
        },
        error: (err: unknown) => {
          this.formError.set(this.productService.extractErrorMessage(err));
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
          this.pendingStatusChange.set(null);
          this.confirmationMessage.set(
            `Product "${updated.name}" status changed to ${this.statusLabel(updated.status)}.`,
          );
          this.triggerLoad();
        },
        error: (err: unknown) => {
          this.pendingStatusChange.set(null);
          this.actionError.set(this.productService.extractErrorMessage(err));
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

  protected formatBytes(sizeBytes: number): string {
    if (sizeBytes < 1024) {
      return `${sizeBytes} B`;
    }
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }

  protected isEditingInactiveCategory(): boolean {
    const editing = this.editingProduct();
    if (!editing) {
      return false;
    }
    return !this.activeCategories().some((cat) => cat.id === editing.categoryId);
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

  private applyProductToForm(product: Product): void {
    this.specificationsArray.clear();
    for (const spec of product.specifications) {
      this.addSpecificationRow(spec);
    }

    this.uploadedImages.set(product.images.map((item) => ({ ...item })));
    this.uploadedDocuments.set(
      product.documents.map((item) => ({
        ...item,
        visibility: item.visibility === 'public' ? 'public' : 'private',
      })),
    );
    this.newDocumentVisibility.set('private');

    this.productForm.patchValue({
      name: product.name,
      categoryId: product.categoryId,
      shortDescription: product.shortDescription,
      detailedDescription: product.detailedDescription,
      status: product.status,
      availableOnRequest: product.availableOnRequest,
    });
    this.productForm.markAsPristine();
    this.productForm.markAsUntouched();
  }

  private buildSpecificationsPayload(): { items: ProductSpecification[]; error: string | null } {
    const items: ProductSpecification[] = [];

    for (let i = 0; i < this.specificationsArray.length; i += 1) {
      const group = this.specificationsArray.at(i);
      const raw = group.getRawValue() as {
        key: string;
        label: string;
        fieldType: SpecificationFieldType;
        unit: string;
        required: boolean;
        displayOrder: number;
        optionsText: string;
        valueText: string;
      };

      const label = raw.label.trim();
      const fieldType = raw.fieldType;
      const options =
        fieldType === 'select'
          ? raw.optionsText
              .split(',')
              .map((opt) => opt.trim())
              .filter(Boolean)
          : [];

      if (fieldType === 'select' && options.length === 0) {
        return {
          items: [],
          error: `Specification "${label || i + 1}" requires comma-separated options for Select type.`,
        };
      }

      let value: string | number | boolean | null = null;
      const rawVal = raw.valueText.trim();
      if (rawVal.length > 0) {
        if (fieldType === 'number') {
          const parsed = Number(rawVal);
          if (!Number.isFinite(parsed)) {
            return {
              items: [],
              error: `Specification "${label || i + 1}" default value must be a valid number.`,
            };
          }
          value = parsed;
        } else if (fieldType === 'boolean') {
          if (rawVal !== 'true' && rawVal !== 'false') {
            return {
              items: [],
              error: `Specification "${label || i + 1}" boolean value must be true or false.`,
            };
          }
          value = rawVal === 'true';
        } else {
          value = rawVal;
        }
      }

      items.push({
        ...(raw.key.trim() ? { key: raw.key.trim() } : {}),
        label,
        fieldType,
        unit: raw.unit.trim(),
        required: Boolean(raw.required),
        displayOrder: Number(raw.displayOrder ?? i),
        options,
        value,
      });
    }

    return { items, error: null };
  }

  private triggerLoad(): void {
    this.loadTrigger$.next({
      search: this.searchQuery().trim(),
      categoryId: this.categoryFilter(),
      status: this.statusFilter(),
      page: this.page(),
      limit: this.limit(),
    });
  }
}
