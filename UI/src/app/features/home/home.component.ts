import { ChangeDetectionStrategy, Component, inject, OnInit, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  COMPANY_STRENGTHS,
  EXPORT_OVERVIEW_POINTS,
  HOME_INTRO,
  KNOWLEDGE_CENTRE_ITEMS,
  VISITOR_JOURNEYS,
} from '../../core/config/company-content.config';
import { PublicAvailabilityStatus, PublicProduct } from '../../models/public-product.model';
import { PublicProductService } from '../../services/public-product.service';
import { BadgeComponent } from '../../shared/components/badge/badge.component';
import { MaritimeSceneComponent } from '../../shared/components/maritime-scene/maritime-scene.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, MaritimeSceneComponent, BadgeComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent implements OnInit {
  private readonly productService = inject(PublicProductService);
  protected readonly scene = viewChild<MaritimeSceneComponent>('maritimeScene');

  protected readonly intro = HOME_INTRO;
  protected readonly journeys = VISITOR_JOURNEYS;
  protected readonly strengths = COMPANY_STRENGTHS;
  protected readonly exportPoints = EXPORT_OVERVIEW_POINTS;
  protected readonly insights = KNOWLEDGE_CENTRE_ITEMS;

  protected readonly products = signal<readonly PublicProduct[]>([]);
  protected readonly productsLoading = signal(true);
  protected readonly productsError = signal('');
  protected readonly brokenImages = signal<ReadonlySet<string>>(new Set());

  ngOnInit(): void {
    this.loadFeaturedProducts();
  }

  protected onPointerMove(event: PointerEvent): void {
    this.scene()?.onPointerMove(event);
  }

  protected loadFeaturedProducts(): void {
    this.productsLoading.set(true);
    this.productsError.set('');

    this.productService.getProducts({ page: 1, limit: 3 }).subscribe({
      next: (res) => {
        this.products.set(res.products);
        this.productsLoading.set(false);
      },
      error: (err) => {
        this.productsError.set(this.productService.extractErrorMessage(err));
        this.productsLoading.set(false);
      },
    });
  }

  protected productImageUrl(product: PublicProduct): string | null {
    const first = product.images[0];
    if (!first || this.brokenImages().has(first.fileId)) {
      return null;
    }
    return this.productService.getPublicMediaUrl(product.slug, 'images', first.fileId);
  }

  protected onImageError(fileId: string): void {
    const next = new Set(this.brokenImages());
    next.add(fileId);
    this.brokenImages.set(next);
  }

  protected availabilityLabel(status: PublicAvailabilityStatus): string {
    return this.productService.availabilityLabel(status);
  }

  protected availabilityVariant(
    status: PublicAvailabilityStatus,
  ): 'success' | 'bronze' | 'neutral' {
    return this.productService.availabilityBadgeVariant(status);
  }
}
