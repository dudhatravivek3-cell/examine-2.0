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
import { FormsModule } from '@angular/forms';
import { catchError, debounceTime, EMPTY, finalize, Subject, switchMap } from 'rxjs';
import {
  AdminShipmentInquiry,
  ListShipmentInquiriesParams,
  ShipmentInquiryPaginationMeta,
  ShipmentInquiryStatus,
  ShipmentInquiryStatusFilter,
} from '../../../models/shipment-inquiry.model';
import { ShipmentInquiryService } from '../../../services/shipment-inquiry.service';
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

export const SHIPMENT_INQUIRY_DEBOUNCE_MS = new InjectionToken<number>(
  'SHIPMENT_INQUIRY_DEBOUNCE_MS',
  {
    providedIn: 'root',
    factory: () => 250,
  },
);

const DEFAULT_META: ShipmentInquiryPaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
  status: 'all',
  country: '',
  search: '',
};

@Component({
  selector: 'app-admin-export-inquiries',
  standalone: true,
  imports: [
    FormsModule,
    CardComponent,
    BadgeComponent,
    ButtonComponent,
    FormFieldComponent,
    LoadingComponent,
    EmptyStateComponent,
  ],
  templateUrl: './admin-export-inquiries.component.html',
  styleUrl: './admin-export-inquiries.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminExportInquiriesComponent implements OnInit {
  private readonly shipmentService = inject(ShipmentInquiryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchDebounceMs = inject(SHIPMENT_INQUIRY_DEBOUNCE_MS);

  private readonly loadTrigger$ = new Subject<ListShipmentInquiriesParams>();
  private readonly searchInput$ = new Subject<string>();

  protected readonly statuses: readonly ShipmentInquiryStatus[] = [
    'new',
    'reviewing',
    'quoted',
    'approved',
    'rejected',
    'closed',
  ];

  protected readonly inquiries = signal<readonly AdminShipmentInquiry[]>([]);
  protected readonly paginationMeta = signal<ShipmentInquiryPaginationMeta>(DEFAULT_META);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly countryFilter = signal('');
  protected readonly statusFilter = signal<ShipmentInquiryStatusFilter>('all');
  protected readonly page = signal(1);

  protected readonly selectedInquiry = signal<AdminShipmentInquiry | null>(null);
  protected readonly loadingDetail = signal(false);
  protected readonly saving = signal(false);
  protected editStatus: ShipmentInquiryStatus = 'new';
  protected editRemarks = '';

  protected readonly totalCount = computed(() => this.paginationMeta().total);
  protected readonly currentPage = computed(() => this.paginationMeta().page);
  protected readonly totalPages = computed(() => this.paginationMeta().totalPages);
  protected readonly hasNextPage = computed(() => this.paginationMeta().hasNextPage);
  protected readonly hasPrevPage = computed(() => this.paginationMeta().hasPrevPage);
  protected readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.countryFilter().trim().length > 0 ||
      this.statusFilter() !== 'all',
  );

  constructor() {
    autoDismissSignal(this.confirmationMessage);
    this.loadTrigger$
      .pipe(
        switchMap((params) => {
          this.loading.set(true);
          this.loadError.set(null);

          return this.shipmentService.getAdminInquiries(params).pipe(
            catchError((err: unknown) => {
              this.loadError.set(this.shipmentService.extractErrorMessage(err));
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
      .subscribe(() => {
        this.page.set(1);
        this.triggerLoad();
      });
  }

  ngOnInit(): void {
    this.triggerLoad();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.selectedInquiry() && !this.saving()) {
      this.closeDetail();
    }
  }

  protected loadInquiries(): void {
    this.triggerLoad();
  }

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.searchInput$.next(this.searchQuery());
  }

  protected onCountryInput(event: Event): void {
    this.countryFilter.set((event.target as HTMLInputElement).value);
    this.searchInput$.next(this.countryFilter());
  }

  protected setStatusFilter(filter: ShipmentInquiryStatusFilter): void {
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
    this.countryFilter.set('');
    this.statusFilter.set('all');
    this.page.set(1);
    this.triggerLoad();
  }

  protected openDetail(inquiry: AdminShipmentInquiry): void {
    this.selectedInquiry.set(inquiry);
    this.editStatus = inquiry.status;
    this.editRemarks = inquiry.internalRemarks;
    this.loadingDetail.set(true);
    this.actionError.set(null);

    this.shipmentService
      .getAdminInquiryById(inquiry.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDetail.set(false)),
      )
      .subscribe({
        next: (fresh) => {
          if (this.selectedInquiry()?.id === fresh.id) {
            this.selectedInquiry.set(fresh);
            this.editStatus = fresh.status;
            this.editRemarks = fresh.internalRemarks;
          }
        },
        error: (err: unknown) =>
          this.actionError.set(this.shipmentService.extractErrorMessage(err)),
      });
  }

  protected closeDetail(): void {
    if (this.saving()) return;
    this.selectedInquiry.set(null);
  }

  protected saveUpdates(): void {
    const inq = this.selectedInquiry();
    if (!inq) return;

    this.saving.set(true);
    this.actionError.set(null);

    this.shipmentService
      .updateAdminInquiry(inq.id, {
        status: this.editStatus,
        internalRemarks: this.editRemarks,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.selectedInquiry.set(updated);
          this.editStatus = updated.status;
          this.editRemarks = updated.internalRemarks;
          this.confirmationMessage.set(
            `Shipment inquiry ${updated.referenceCode} updated (${updated.status}).`,
          );
          this.triggerLoad();
        },
        error: (err: unknown) =>
          this.actionError.set(this.shipmentService.extractErrorMessage(err)),
      });
  }

  protected statusBadge(status: ShipmentInquiryStatus): BadgeVariant {
    if (status === 'approved' || status === 'quoted') return 'success';
    if (status === 'new' || status === 'reviewing') return 'bronze';
    if (status === 'rejected') return 'error';
    return 'neutral';
  }

  protected dismissConfirmation(): void {
    this.confirmationMessage.set(null);
  }

  private triggerLoad(): void {
    this.loadTrigger$.next({
      search: this.searchQuery().trim(),
      country: this.countryFilter().trim(),
      status: this.statusFilter(),
      page: this.page(),
      limit: 10,
    });
  }
}
