import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  InjectionToken,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, EMPTY, finalize, Subject, switchMap } from 'rxjs';
import {
  ListPublicProductsParams,
  PublicCategory,
  PublicPaginationMeta,
  PublicProduct,
} from '../../models/public-product.model';
import { PublicProductService } from '../../services/public-product.service';
import {
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
  LoadingComponent,
} from '../../shared';

export const PUBLIC_CATALOGUE_DEBOUNCE_MS = new InjectionToken<number>(
  'PUBLIC_CATALOGUE_DEBOUNCE_MS',
  {
    providedIn: 'root',
    factory: () => 250,
  },
);

const DEFAULT_META: PublicPaginationMeta = {
  page: 1,
  limit: 12,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
};

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [RouterLink, CardComponent, BadgeComponent, ButtonComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './products.component.html',
  styleUrl: './products.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsComponent implements OnInit {
  private readonly productService = inject(PublicProductService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchDebounceMs = inject(PUBLIC_CATALOGUE_DEBOUNCE_MS);

  private readonly loadTrigger$ = new Subject<ListPublicProductsParams>();
  private readonly searchInput$ = new Subject<string>();

  protected readonly categories = signal<readonly PublicCategory[]>([]);
  protected readonly products = signal<readonly PublicProduct[]>([]);
  protected readonly paginationMeta = signal<PublicPaginationMeta>(DEFAULT_META);

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly searchQuery = signal('');
  protected readonly categoryFilter = signal('all');
  protected readonly page = signal(1);
  protected readonly failedImageProductIds = signal<ReadonlySet<string>>(new Set());

  protected readonly currentPage = computed(() => this.paginationMeta().page);
  protected readonly totalPages = computed(() => this.paginationMeta().totalPages);
  protected readonly hasNextPage = computed(() => this.paginationMeta().hasNextPage);
  protected readonly hasPrevPage = computed(() => this.paginationMeta().hasPrevPage);
  protected readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.categoryFilter() !== 'all',
  );

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap((params) => {
          this.loading.set(true);
          this.loadError.set(null);

          return this.productService.getProducts(params).pipe(
            catchError((err: unknown) => {
              this.loadError.set(this.productService.extractErrorMessage(err));
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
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

  ngOnInit(): void {
    this.productService
      .getCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cats) => this.categories.set(cats),
        error: () => this.categories.set([]),
      });

    this.triggerLoad();
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.searchInput$.next(value);
  }

  protected selectCategory(categoryId: string): void {
    if (this.categoryFilter() === categoryId) {
      return;
    }
    this.categoryFilter.set(categoryId);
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
    this.page.set(1);
    this.triggerLoad();
  }

  protected retryLoad(): void {
    this.triggerLoad();
  }

  protected markImageFailed(productId: string): void {
    this.failedImageProductIds.update((current) => {
      const next = new Set(current);
      next.add(productId);
      return next;
    });
  }

  protected getPrimaryImageUrl(product: PublicProduct): string | null {
    if (this.failedImageProductIds().has(product.id)) {
      return null;
    }
    const first = product.images[0];
    return first
      ? this.productService.getPublicMediaUrl(product.slug, 'images', first.fileId)
      : null;
  }

  protected availabilityLabel(status: PublicProduct['availabilityStatus']): string {
    return this.productService.availabilityLabel(status);
  }

  protected availabilityBadge(status: PublicProduct['availabilityStatus']): 'success' | 'bronze' | 'neutral' {
    return this.productService.availabilityBadgeVariant(status);
  }

  private triggerLoad(): void {
    this.loadTrigger$.next({
      search: this.searchQuery().trim(),
      categoryId: this.categoryFilter(),
      page: this.page(),
      limit: 12,
    });
  }
}
