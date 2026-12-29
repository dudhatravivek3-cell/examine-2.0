import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  ContentFeaturedImage,
  ContentItem,
  ContentPaginationMeta,
  ContentStatus,
  ContentStatusFilter,
  ContentType,
  ContentTypeFilter,
} from '../../../models/content.model';
import { ProductCategory } from '../../../models/product-category.model';
import { Product } from '../../../models/product.model';
import { ContentService } from '../../../services/content.service';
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

const DEFAULT_META: ContentPaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
};

@Component({
  selector: 'app-admin-content',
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
  templateUrl: './admin-content.component.html',
  styleUrl: './admin-content.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminContentComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly contentService = inject(ContentService);
  private readonly categoryService = inject(ProductCategoryService);
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly items = signal<readonly ContentItem[]>([]);
  protected readonly meta = signal<ContentPaginationMeta>(DEFAULT_META);
  protected readonly categories = signal<readonly ProductCategory[]>([]);
  protected readonly products = signal<readonly Product[]>([]);

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly feedback = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly typeFilter = signal<ContentTypeFilter>('all');
  protected readonly statusFilter = signal<ContentStatusFilter>('all');
  protected readonly page = signal(1);

  protected readonly modalOpen = signal(false);
  protected readonly editingItem = signal<ContentItem | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly previewMode = signal(false);

  protected readonly featuredImage = signal<ContentFeaturedImage | null>(null);
  protected readonly uploadingImage = signal(false);
  protected readonly selectedProductIds = signal<readonly string[]>([]);

  protected readonly contentForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(160)]],
    slug: ['', [Validators.maxLength(180)]],
    contentType: ['knowledge' as ContentType, [Validators.required]],
    excerpt: ['', [Validators.maxLength(400)]],
    body: ['', [Validators.required, Validators.maxLength(50000)]],
    categoryId: [''],
    tagsText: [''],
    author: ['', [Validators.maxLength(100)]],
    status: ['draft' as ContentStatus, [Validators.required]],
    displayOrder: [0, [Validators.min(0)]],
    seoTitle: ['', [Validators.maxLength(120)]],
    seoDescription: ['', [Validators.maxLength(260)]],
    imageAlt: ['', [Validators.maxLength(160)]],
  });

  protected readonly totalPages = computed(() => this.meta().totalPages || 1);

  constructor() {
    autoDismissSignal(this.feedback);
    autoDismissSignal(this.actionError);
  }

  ngOnInit(): void {
    this.loadItems();
    this.loadReferenceData();
  }

  protected loadItems(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.contentService
      .getAdminList({
        search: this.searchQuery(),
        contentType: this.typeFilter(),
        status: this.statusFilter(),
        page: this.page(),
        limit: 10,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.meta.set(res.meta);
        },
        error: (err) => this.loadError.set(this.contentService.extractErrorMessage(err)),
      });
  }

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.page.set(1);
    this.loadItems();
  }

  protected onTypeFilterChange(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value as ContentTypeFilter);
    this.page.set(1);
    this.loadItems();
  }

  protected onStatusFilterChange(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as ContentStatusFilter);
    this.page.set(1);
    this.loadItems();
  }

  protected goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.loadItems();
  }

  protected openCreateModal(): void {
    this.editingItem.set(null);
    this.formError.set(null);
    this.previewMode.set(false);
    this.featuredImage.set(null);
    this.selectedProductIds.set([]);
    this.contentForm.reset({
      title: '',
      slug: '',
      contentType: 'knowledge',
      excerpt: '',
      body: '',
      categoryId: '',
      tagsText: '',
      author: '',
      status: 'draft',
      displayOrder: 0,
      seoTitle: '',
      seoDescription: '',
      imageAlt: '',
    });
    this.modalOpen.set(true);
  }

  protected openEditModal(item: ContentItem): void {
    this.editingItem.set(item);
    this.formError.set(null);
    this.previewMode.set(false);
    this.featuredImage.set(item.featuredImage ? { ...item.featuredImage } : null);
    this.selectedProductIds.set([...item.relatedProductIds]);
    this.contentForm.reset({
      title: item.title,
      slug: item.slug,
      contentType: item.contentType,
      excerpt: item.excerpt,
      body: item.body,
      categoryId: item.categoryId ?? '',
      tagsText: item.tags.join(', '),
      author: item.author,
      status: item.status,
      displayOrder: item.displayOrder,
      seoTitle: item.seoTitle,
      seoDescription: item.seoDescription,
      imageAlt: item.featuredImage?.alt ?? '',
    });
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    if (this.saving()) return;
    this.modalOpen.set(false);
    this.editingItem.set(null);
  }

  protected insertSnippet(snippet: string): void {
    const ctrl = this.contentForm.controls.body;
    const current = ctrl.value;
    ctrl.setValue(current ? `${current}\n${snippet}` : snippet);
    ctrl.markAsDirty();
  }

  protected toggleProductSelection(productId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedProductIds.update((list) =>
      checked ? Array.from(new Set([...list, productId])) : list.filter((id) => id !== productId),
    );
  }

  protected onFeaturedImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.uploadingImage.set(true);
    this.formError.set(null);
    this.contentService
      .uploadFeaturedImage(file)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.uploadingImage.set(false)),
      )
      .subscribe({
        next: (meta) => {
          this.featuredImage.set({
            fileId: meta.fileId,
            mimeType: meta.mimeType,
            sizeBytes: meta.sizeBytes,
            storedAt: meta.storedAt,
            alt: this.contentForm.controls.imageAlt.value.trim() || file.name.slice(0, 120),
          });
        },
        error: (err) => this.formError.set(this.contentService.extractErrorMessage(err)),
      });
  }

  protected removeFeaturedImage(): void {
    this.featuredImage.set(null);
  }

  protected onSubmit(): void {
    this.formError.set(null);
    if (this.contentForm.invalid) {
      this.contentForm.markAllAsTouched();
      return;
    }

    const raw = this.contentForm.getRawValue();
    const tags = raw.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const img = this.featuredImage();
    const payload = {
      title: raw.title.trim(),
      ...(raw.slug.trim() ? { slug: raw.slug.trim() } : {}),
      contentType: raw.contentType,
      excerpt: raw.excerpt.trim(),
      body: raw.body.trim(),
      featuredImage: img ? { ...img, alt: raw.imageAlt.trim() || img.alt } : null,
      categoryId: raw.categoryId || null,
      relatedProductIds: this.selectedProductIds(),
      tags,
      author: raw.author.trim(),
      status: raw.status,
      displayOrder: Number(raw.displayOrder) || 0,
      seoTitle: raw.seoTitle.trim(),
      seoDescription: raw.seoDescription.trim(),
    };

    const editing = this.editingItem();
    this.saving.set(true);
    const req$ = editing
      ? this.contentService.update(editing.id, payload)
      : this.contentService.create(payload);

    req$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (saved) => {
          this.modalOpen.set(false);
          this.feedback.set(editing ? `Updated "${saved.title}".` : `Created "${saved.title}".`);
          this.loadItems();
        },
        error: (err) => this.formError.set(this.contentService.extractErrorMessage(err)),
      });
  }

  protected quickStatus(item: ContentItem, status: ContentStatus): void {
    this.actionError.set(null);
    this.contentService
      .setStatus(item.id, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.feedback.set(`"${updated.title}" marked as ${this.statusLabel(updated.status)}.`);
          this.loadItems();
        },
        error: (err) => this.actionError.set(this.contentService.extractErrorMessage(err)),
      });
  }

  protected typeLabel(type: ContentType): string {
    return this.contentService.contentTypeLabel(type);
  }

  protected statusLabel(status: ContentStatus): string {
    return this.contentService.statusLabel(status);
  }

  protected statusVariant(status: ContentStatus): BadgeVariant {
    return this.contentService.statusBadgeVariant(status);
  }

  protected formatDate(value: string | null | undefined): string {
    return value ? new Date(value).toLocaleDateString() : '—';
  }

  private loadReferenceData(): void {
    this.categoryService
      .getCategories({ page: 1, limit: 100, status: 'active' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => this.categories.set(res.categories),
        error: () => {},
      });

    this.productService
      .getProducts({ page: 1, limit: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => this.products.set(res.products),
        error: () => {},
      });
  }
}
