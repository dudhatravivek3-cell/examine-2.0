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
  BatchStatusFilter,
  InventoryBatch,
  InventoryPaginationMeta,
  ListBatchesParams,
  ProductInventorySummary,
} from '../../../models/inventory.model';
import { Product } from '../../../models/product.model';
import { InventoryService } from '../../../services/inventory.service';
import { ProductService } from '../../../services/product.service';
import {
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
  FormFieldComponent,
  LoadingComponent,
} from '../../../shared';
import { autoDismissSignal } from '../../../shared/utils/auto-dismiss';

export const INVENTORY_SEARCH_DEBOUNCE_MS = new InjectionToken<number>(
  'INVENTORY_SEARCH_DEBOUNCE_MS',
  {
    providedIn: 'root',
    factory: () => 250,
  },
);

const DEFAULT_META: InventoryPaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
  status: 'all',
  productId: '',
  search: '',
};

function availableWithinInitialValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const initialPcs = Number(group.get('initialPcs')?.value ?? 0);
    const availablePcs = Number(group.get('availablePcs')?.value ?? 0);
    const initialCarats = Number(group.get('initialCarats')?.value ?? 0);
    const availableCarats = Number(group.get('availableCarats')?.value ?? 0);

    const errors: Record<string, boolean> = {};
    if (availablePcs > initialPcs) {
      errors['pcsExceedsInitial'] = true;
    }
    if (availableCarats > initialCarats) {
      errors['caratsExceedsInitial'] = true;
    }
    return Object.keys(errors).length > 0 ? errors : null;
  };
}

@Component({
  selector: 'app-admin-inventory',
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
  templateUrl: './admin-inventory.component.html',
  styleUrl: './admin-inventory.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminInventoryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly inventoryService = inject(InventoryService);
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchDebounceMs = inject(INVENTORY_SEARCH_DEBOUNCE_MS);

  private readonly loadTrigger$ = new Subject<ListBatchesParams>();
  private readonly searchInput$ = new Subject<string>();

  protected readonly activeTab = signal<'batches' | 'summaries'>('batches');

  protected readonly batches = signal<readonly InventoryBatch[]>([]);
  protected readonly summaries = signal<readonly ProductInventorySummary[]>([]);
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly paginationMeta = signal<InventoryPaginationMeta>(DEFAULT_META);

  protected readonly loadingBatches = signal(true);
  protected readonly loadingSummaries = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly summaryError = signal<string | null>(null);
  protected readonly productsError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly productFilter = signal('all');
  protected readonly statusFilter = signal<BatchStatusFilter>('all');
  protected readonly page = signal(1);
  protected readonly limit = signal(10);

  protected readonly formModalOpen = signal(false);
  protected readonly editingBatch = signal<InventoryBatch | null>(null);
  protected readonly loadingDetails = signal(false);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly pendingStatusChange = signal<{
    batch: InventoryBatch;
    nextIsActive: boolean;
  } | null>(null);
  protected readonly toggling = signal(false);

  protected readonly batchForm = this.fb.nonNullable.group(
    {
      productId: ['', [Validators.required]],
      batchNumber: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
      initialPcs: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
      initialCarats: [0, [Validators.required, Validators.min(0)]],
      availablePcs: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
      availableCarats: [0, [Validators.required, Validators.min(0)]],
      entryDate: [this.todayIsoDate(), [Validators.required]],
      isActive: [true],
      remarks: ['', [Validators.maxLength(500)]],
    },
    { validators: availableWithinInitialValidator() },
  );

  protected readonly totalCount = computed(() => this.paginationMeta().total);
  protected readonly currentPage = computed(() => this.paginationMeta().page);
  protected readonly totalPages = computed(() => this.paginationMeta().totalPages);
  protected readonly hasNextPage = computed(() => this.paginationMeta().hasNextPage);
  protected readonly hasPrevPage = computed(() => this.paginationMeta().hasPrevPage);

  protected readonly pageRangeLabel = computed(() => {
    const meta = this.paginationMeta();
    if (meta.total === 0) {
      return '0 batches';
    }
    const start = (meta.page - 1) * meta.limit + 1;
    const end = Math.min(meta.page * meta.limit, meta.total);
    return `Showing ${start}-${end} of ${meta.total}`;
  });

  protected readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.productFilter() !== 'all' ||
      this.statusFilter() !== 'all',
  );

  constructor() {
    autoDismissSignal(this.confirmationMessage);
    this.loadTrigger$
      .pipe(
        switchMap((params) => {
          this.loadingBatches.set(true);
          this.loadError.set(null);

          return this.inventoryService.getBatches(params).pipe(
            catchError((err: unknown) => {
              this.loadError.set(this.inventoryService.extractErrorMessage(err));
              return EMPTY;
            }),
            finalize(() => this.loadingBatches.set(false)),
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
        this.batches.set(result.batches);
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
    this.loadProducts();
    this.loadSummaries();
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

  protected setTab(tab: 'batches' | 'summaries'): void {
    this.activeTab.set(tab);
    if (tab === 'summaries') {
      this.loadSummaries();
    }
  }

  protected viewProductBatches(productId: string): void {
    this.productFilter.set(productId);
    this.statusFilter.set('all');
    this.searchQuery.set('');
    this.page.set(1);
    this.activeTab.set('batches');
    this.triggerLoad();
  }

  protected loadBatches(): void {
    this.triggerLoad();
  }

  protected loadProducts(): void {
    this.productsError.set(null);
    this.productService
      .getProducts({ page: 1, limit: 100, status: 'all' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => this.products.set(result.products),
        error: (err: unknown) =>
          this.productsError.set(this.productService.extractErrorMessage(err)),
      });
  }

  protected loadSummaries(): void {
    this.loadingSummaries.set(true);
    this.summaryError.set(null);
    this.inventoryService
      .getProductSummaries()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingSummaries.set(false)),
      )
      .subscribe({
        next: (items) => this.summaries.set(items),
        error: (err: unknown) =>
          this.summaryError.set(this.inventoryService.extractErrorMessage(err)),
      });
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.searchInput$.next(value);
  }

  protected onProductFilterChange(event: Event): void {
    this.productFilter.set((event.target as HTMLSelectElement).value || 'all');
    this.page.set(1);
    this.triggerLoad();
  }

  protected setStatusFilter(filter: BatchStatusFilter): void {
    if (this.statusFilter() === filter) {
      return;
    }
    this.statusFilter.set(filter);
    this.page.set(1);
    this.triggerLoad();
  }

  protected onPageSizeChange(event: Event): void {
    const nextLimit = Number((event.target as HTMLSelectElement).value);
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
    this.productFilter.set('all');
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
    this.editingBatch.set(null);
    this.loadingDetails.set(false);
    this.formError.set(null);
    this.batchForm.reset({
      productId: this.productFilter() !== 'all' ? this.productFilter() : '',
      batchNumber: '',
      initialPcs: 0,
      initialCarats: 0,
      availablePcs: 0,
      availableCarats: 0,
      entryDate: this.todayIsoDate(),
      isActive: true,
      remarks: '',
    });
    this.batchForm.markAsPristine();
    this.batchForm.markAsUntouched();
    this.formModalOpen.set(true);
  }

  protected openEditModal(batch: InventoryBatch): void {
    this.editingBatch.set(batch);
    this.loadingDetails.set(true);
    this.formError.set(null);
    this.applyBatchToForm(batch);
    this.formModalOpen.set(true);

    this.inventoryService
      .getBatchById(batch.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDetails.set(false)),
      )
      .subscribe({
        next: (fresh) => {
          if (this.editingBatch()?.id !== fresh.id || !this.formModalOpen()) {
            return;
          }
          this.editingBatch.set(fresh);
          if (!this.batchForm.dirty) {
            this.applyBatchToForm(fresh);
          }
        },
        error: (err: unknown) => {
          if (this.formModalOpen() && this.editingBatch()?.id === batch.id) {
            this.formError.set(this.inventoryService.extractErrorMessage(err));
          }
        },
      });
  }

  protected closeFormModal(): void {
    if (this.saving()) {
      return;
    }
    this.formModalOpen.set(false);
    this.editingBatch.set(null);
    this.loadingDetails.set(false);
    this.formError.set(null);
  }

  protected submitBatchForm(): void {
    this.formError.set(null);
    if (this.batchForm.invalid) {
      this.batchForm.markAllAsTouched();
      return;
    }

    const raw = this.batchForm.getRawValue();
    const editing = this.editingBatch();
    this.saving.set(true);

    const payload = {
      productId: raw.productId,
      batchNumber: raw.batchNumber.trim(),
      initialPcs: Number(raw.initialPcs),
      initialCarats: Number(raw.initialCarats),
      availablePcs: Number(raw.availablePcs),
      availableCarats: Number(raw.availableCarats),
      entryDate: raw.entryDate,
      isActive: Boolean(raw.isActive),
      remarks: raw.remarks.trim(),
    };

    const request$ = editing
      ? this.inventoryService.updateBatch(editing.id, payload)
      : this.inventoryService.createBatch(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (saved) => {
          this.formModalOpen.set(false);
          this.editingBatch.set(null);
          this.actionError.set(null);
          this.confirmationMessage.set(
            editing
              ? `Batch "${saved.batchNumber}" updated.`
              : `Batch "${saved.batchNumber}" created.`,
          );
          if (!editing) {
            this.page.set(1);
          }
          this.triggerLoad();
          this.loadSummaries();
        },
        error: (err: unknown) => {
          this.formError.set(this.inventoryService.extractErrorMessage(err));
        },
      });
  }

  protected requestStatusChange(batch: InventoryBatch): void {
    this.actionError.set(null);
    this.pendingStatusChange.set({ batch, nextIsActive: !batch.isActive });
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

    this.inventoryService
      .setBatchStatus(pending.batch.id, pending.nextIsActive)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.toggling.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.pendingStatusChange.set(null);
          this.confirmationMessage.set(
            `Batch "${updated.batchNumber}" ${updated.isActive ? 'activated' : 'deactivated'}.`,
          );
          this.triggerLoad();
          this.loadSummaries();
        },
        error: (err: unknown) => {
          this.pendingStatusChange.set(null);
          this.actionError.set(this.inventoryService.extractErrorMessage(err));
        },
      });
  }

  protected getFieldError(field: 'productId' | 'batchNumber' | 'entryDate'): string {
    const ctrl = this.batchForm.controls[field];
    if (!ctrl.touched && !ctrl.dirty) {
      return '';
    }
    if (ctrl.hasError('required')) {
      if (field === 'productId') return 'Product selection is required.';
      if (field === 'batchNumber') return 'Batch reference is required.';
      return 'Entry date is required.';
    }
    if (field === 'batchNumber' && ctrl.hasError('minlength')) {
      return 'Batch reference must be at least 2 characters.';
    }
    return '';
  }

  protected getAvailablePcsError(): string {
    const ctrl = this.batchForm.controls.availablePcs;
    if (!ctrl.touched && !ctrl.dirty && !this.batchForm.touched) {
      return '';
    }
    if (ctrl.hasError('min') || ctrl.hasError('pattern')) {
      return 'Available PCS must be a non-negative integer.';
    }
    if (this.batchForm.hasError('pcsExceedsInitial')) {
      return 'Available PCS cannot exceed initial PCS.';
    }
    return '';
  }

  protected getAvailableCaratsError(): string {
    const ctrl = this.batchForm.controls.availableCarats;
    if (!ctrl.touched && !ctrl.dirty && !this.batchForm.touched) {
      return '';
    }
    if (ctrl.hasError('min')) {
      return 'Available carats must be non-negative.';
    }
    if (this.batchForm.hasError('caratsExceedsInitial')) {
      return 'Available carats cannot exceed initial carats.';
    }
    return '';
  }

  private applyBatchToForm(batch: InventoryBatch): void {
    this.batchForm.reset({
      productId: batch.productId,
      batchNumber: batch.batchNumber,
      initialPcs: batch.initialPcs,
      initialCarats: batch.initialCarats,
      availablePcs: batch.availablePcs,
      availableCarats: batch.availableCarats,
      entryDate: batch.entryDate,
      isActive: batch.isActive,
      remarks: batch.remarks,
    });
    this.batchForm.markAsPristine();
    this.batchForm.markAsUntouched();
  }

  private triggerLoad(): void {
    this.loadTrigger$.next({
      search: this.searchQuery().trim(),
      productId: this.productFilter(),
      status: this.statusFilter(),
      page: this.page(),
      limit: this.limit(),
    });
  }

  private todayIsoDate(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
