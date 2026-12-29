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
import { catchError, debounceTime, EMPTY, finalize, Subject, switchMap } from 'rxjs';
import {
  AdminProductInquiry,
  InquiryPaginationMeta,
  InquiryStatus,
  InquiryStatusFilter,
  ListInquiriesParams,
} from '../../../models/public-product.model';
import { AdminInquiryService } from '../../../services/admin-inquiry.service';
import {
  BadgeComponent,
  BadgeVariant,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
  LoadingComponent,
} from '../../../shared';
import { autoDismissSignal } from '../../../shared/utils/auto-dismiss';

export const INQUIRY_SEARCH_DEBOUNCE_MS = new InjectionToken<number>(
  'INQUIRY_SEARCH_DEBOUNCE_MS',
  {
    providedIn: 'root',
    factory: () => 250,
  },
);

const DEFAULT_META: InquiryPaginationMeta = {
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

@Component({
  selector: 'app-admin-inquiries',
  standalone: true,
  imports: [CardComponent, BadgeComponent, ButtonComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './admin-inquiries.component.html',
  styleUrl: './admin-inquiries.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminInquiriesComponent implements OnInit {
  private readonly inquiryService = inject(AdminInquiryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchDebounceMs = inject(INQUIRY_SEARCH_DEBOUNCE_MS);

  private readonly loadTrigger$ = new Subject<ListInquiriesParams>();
  private readonly searchInput$ = new Subject<string>();

  protected readonly inquiries = signal<readonly AdminProductInquiry[]>([]);
  protected readonly paginationMeta = signal<InquiryPaginationMeta>(DEFAULT_META);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<InquiryStatusFilter>('all');
  protected readonly page = signal(1);
  protected readonly limit = signal(10);

  protected readonly selectedInquiry = signal<AdminProductInquiry | null>(null);
  protected readonly loadingDetail = signal(false);
  protected readonly updatingStatus = signal(false);

  protected readonly totalCount = computed(() => this.paginationMeta().total);
  protected readonly currentPage = computed(() => this.paginationMeta().page);
  protected readonly totalPages = computed(() => this.paginationMeta().totalPages);
  protected readonly hasNextPage = computed(() => this.paginationMeta().hasNextPage);
  protected readonly hasPrevPage = computed(() => this.paginationMeta().hasPrevPage);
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

          return this.inquiryService.getInquiries(params).pipe(
            catchError((err: unknown) => {
              this.loadError.set(this.inquiryService.extractErrorMessage(err));
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.inquiries.set(result.inquiries);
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
  protected onEscape(): void {
    if (this.selectedInquiry() && !this.updatingStatus()) {
      this.closeDetail();
    }
  }

  protected loadInquiries(): void {
    this.triggerLoad();
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.searchInput$.next(value);
  }

  protected setStatusFilter(filter: InquiryStatusFilter): void {
    if (this.statusFilter() === filter) return;
    this.statusFilter.set(filter);
    this.page.set(1);
    this.triggerLoad();
  }

  protected goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage === this.page()) return;
    this.page.set(nextPage);
    this.triggerLoad();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.page.set(1);
    this.triggerLoad();
  }

  protected openDetail(inquiry: AdminProductInquiry): void {
    this.selectedInquiry.set(inquiry);
    this.loadingDetail.set(true);
    this.actionError.set(null);

    this.inquiryService
      .getInquiryById(inquiry.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDetail.set(false)),
      )
      .subscribe({
        next: (fresh) => {
          if (this.selectedInquiry()?.id === fresh.id) {
            this.selectedInquiry.set(fresh);
          }
        },
        error: (err: unknown) =>
          this.actionError.set(this.inquiryService.extractErrorMessage(err)),
      });
  }

  protected closeDetail(): void {
    if (this.updatingStatus()) return;
    this.selectedInquiry.set(null);
  }

  protected updateStatus(status: InquiryStatus): void {
    const inquiry = this.selectedInquiry();
    if (!inquiry) return;

    this.updatingStatus.set(true);
    this.actionError.set(null);

    this.inquiryService
      .updateStatus(inquiry.id, status)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.updatingStatus.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.selectedInquiry.set(updated);
          this.confirmationMessage.set(
            `Inquiry ${updated.referenceCode} marked as ${this.statusLabel(updated.status)}.`,
          );
          this.triggerLoad();
        },
        error: (err: unknown) =>
          this.actionError.set(this.inquiryService.extractErrorMessage(err)),
      });
  }

  protected statusBadge(status: InquiryStatus): BadgeVariant {
    if (status === 'new') return 'bronze';
    if (status === 'reviewed') return 'success';
    return 'neutral';
  }

  protected statusLabel(status: InquiryStatus): string {
    if (status === 'new') return 'New';
    if (status === 'reviewed') return 'Reviewed';
    return 'Closed';
  }

  protected dismissConfirmation(): void {
    this.confirmationMessage.set(null);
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
