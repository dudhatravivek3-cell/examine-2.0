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
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ContentItem } from '../../models/content.model';
import {
  ProductInquiryReceipt,
  PublicProduct,
} from '../../models/public-product.model';
import { ContentService } from '../../services/content.service';
import { PublicProductService } from '../../services/public-product.service';
import {
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  EmptyStateComponent,
  FormFieldComponent,
  LoadingComponent,
} from '../../shared';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    CardComponent,
    BadgeComponent,
    ButtonComponent,
    FormFieldComponent,
    LoadingComponent,
    EmptyStateComponent,
  ],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(PublicProductService);
  private readonly contentService = inject(ContentService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly product = signal<PublicProduct | null>(null);
  protected readonly relatedArticles = signal<readonly ContentItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly selectedImageIndex = signal(0);
  protected readonly failedImageIds = signal<ReadonlySet<string>>(new Set());

  protected readonly submitting = signal(false);
  protected readonly inquiryError = signal<string | null>(null);
  protected readonly inquiryReceipt = signal<ProductInquiryReceipt | null>(null);

  protected readonly inquiryForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    company: ['', [Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
    phone: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(30)]],
    country: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    quantity: [1, [Validators.required, Validators.min(0.01)]],
    unit: ['MT', [Validators.required, Validators.maxLength(30)]],
    message: ['', [Validators.maxLength(2000)]],
    website: [''],
  });

  protected readonly activeImage = computed(() => {
    const prod = this.product();
    if (!prod || prod.images.length === 0) {
      return null;
    }
    const index = Math.min(this.selectedImageIndex(), prod.images.length - 1);
    const img = prod.images[index];
    if (!img || this.failedImageIds().has(img.fileId)) {
      return null;
    }
    return {
      fileId: img.fileId,
      url: this.productService.getPublicMediaUrl(prod.slug, 'images', img.fileId),
      alt: img.title || prod.name,
    };
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug');
      if (slug) {
        this.loadProduct(slug);
      }
    });
  }

  protected selectImage(index: number): void {
    this.selectedImageIndex.set(index);
  }

  protected markImageFailed(fileId: string): void {
    this.failedImageIds.update((current) => {
      const next = new Set(current);
      next.add(fileId);
      return next;
    });
  }

  protected formatDocSize(sizeBytes: number): string {
    return sizeBytes < 1024 ? `${sizeBytes} B` : `${(sizeBytes / 1024).toFixed(1)} KB`;
  }

  protected documentViewUrl(slug: string, fileId: string): string {
    return this.productService.getPublicDocumentUrl(slug, fileId, false);
  }

  protected documentDownloadUrl(slug: string, fileId: string): string {
    return this.productService.getPublicDocumentUrl(slug, fileId, true);
  }

  protected isViewableDocument(mimeType: string): boolean {
    return this.productService.isViewableDocument(mimeType);
  }

  protected documentTypeLabel(mimeType: string): string {
    return this.productService.documentTypeLabel(mimeType);
  }

  protected imageUrl(slug: string, fileId: string): string {
    return this.productService.getPublicMediaUrl(slug, 'images', fileId);
  }

  protected scrollToInquiry(): void {
    const el = document.getElementById('product-inquiry-section');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected availabilityLabel(status: PublicProduct['availabilityStatus']): string {
    return this.productService.availabilityLabel(status);
  }

  protected availabilityBadge(status: PublicProduct['availabilityStatus']): 'success' | 'bronze' | 'neutral' {
    return this.productService.availabilityBadgeVariant(status);
  }

  protected getError(field: 'name' | 'email' | 'phone' | 'country' | 'quantity' | 'unit'): string {
    const ctrl = this.inquiryForm.controls[field];
    if (!ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.hasError('required')) return 'This field is required.';
    if (field === 'email' && ctrl.hasError('email')) return 'Enter a valid email address.';
    if (field === 'quantity' && ctrl.hasError('min')) return 'Enter a positive quantity.';
    if (ctrl.hasError('minlength')) return 'Value is too short.';
    return '';
  }

  protected onSubmitInquiry(): void {
    const prod = this.product();
    if (!prod) return;
    this.inquiryError.set(null);

    if (this.inquiryForm.invalid) {
      this.inquiryForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const raw = this.inquiryForm.getRawValue();

    this.productService
      .submitInquiry({
        productId: prod.id,
        name: raw.name,
        company: raw.company,
        email: raw.email,
        phone: raw.phone,
        country: raw.country,
        quantity: raw.quantity,
        unit: raw.unit,
        message: raw.message,
        website: raw.website,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (receipt) => {
          this.inquiryReceipt.set(receipt);
          this.inquiryForm.reset({
            name: '',
            company: '',
            email: '',
            phone: '',
            country: '',
            quantity: 1,
            unit: 'MT',
            message: '',
            website: '',
          });
        },
        error: (err: unknown) => {
          this.inquiryError.set(this.productService.extractErrorMessage(err));
        },
      });
  }

  protected sendAnotherInquiry(): void {
    this.inquiryReceipt.set(null);
    this.inquiryError.set(null);
  }

  private loadProduct(slug: string): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.selectedImageIndex.set(0);
    this.failedImageIds.set(new Set());
    this.inquiryReceipt.set(null);

    this.productService
      .getProductBySlug(slug)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (prod) => {
          this.product.set(prod);
          this.loadRelatedArticles(prod.id);
        },
        error: (err: unknown) => this.loadError.set(this.productService.extractErrorMessage(err)),
      });
  }

  private loadRelatedArticles(productId: string): void {
    this.contentService
      .getPublicList({ productId, limit: 5 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => this.relatedArticles.set(res.items),
        error: () => this.relatedArticles.set([]),
      });
  }
}
