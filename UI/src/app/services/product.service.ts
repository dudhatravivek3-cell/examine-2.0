import { inject, Injectable, InjectionToken } from '@angular/core';
import { delay, Observable, of, switchMap, throwError } from 'rxjs';
import { Product, ProductInput, ProductStatus } from '../models/product.model';

export const PRODUCT_MOCK_DELAY_MS = new InjectionToken<number>('PRODUCT_MOCK_DELAY_MS', {
  providedIn: 'root',
  factory: () => 150,
});

const INITIAL_MOCK_PRODUCTS: readonly Product[] = [
  {
    id: 'prod-1',
    name: 'Refined Grain Export Lot',
    categoryId: 'mock-cat-1',
    categoryName: 'Agricultural Commodities',
    shortDescription: 'Export-compliant bulk grain shipment prepared for containerized transit.',
    detailedDescription:
      'Standardized bulk agricultural grain packed for international port dispatch with moisture-controlled handling and export documentation support.',
    status: 'published',
    updatedAt: '2026-12-20',
  },
  {
    id: 'prod-2',
    name: 'Industrial Base Polymer',
    categoryId: 'mock-cat-2',
    categoryName: 'Industrial Chemicals',
    shortDescription: 'Commercial-grade polymer feedstock for manufacturing supply chains.',
    detailedDescription:
      'Uniform industrial polymer resin supplied in palletized bulk packaging for regional and overseas industrial manufacturing buyers.',
    status: 'draft',
    updatedAt: '2026-12-22',
  },
  {
    id: 'prod-3',
    name: 'Structural Steel Billet',
    categoryId: 'mock-cat-3',
    categoryName: 'Metals & Minerals',
    shortDescription: 'Standard metallurgical billet stock for rolling mills and fabrication.',
    detailedDescription:
      'Semi-finished ferrous billet inventory prepared for ocean freight and long-term industrial procurement contracts.',
    status: 'archived',
    updatedAt: '2026-12-14',
  },
];

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly mockDelayMs = inject(PRODUCT_MOCK_DELAY_MS);
  private products: Product[] = INITIAL_MOCK_PRODUCTS.map((item) => ({ ...item }));
  private sequence = INITIAL_MOCK_PRODUCTS.length;

  getProducts(simulateError = false): Observable<Product[]> {
    return this.respond(() => {
      if (simulateError) {
        throw new Error('Unable to load products right now. Please try again.');
      }
      return this.products.map((item) => ({ ...item }));
    });
  }

  createProduct(input: ProductInput): Observable<Product> {
    return this.respond(() => {
      const normalized = this.normalizeInput(input);
      this.assertUniqueName(normalized.name);

      this.sequence += 1;
      const created: Product = {
        id: `prod-${this.sequence}-${Date.now()}`,
        name: normalized.name,
        categoryId: normalized.categoryId,
        categoryName: normalized.categoryName,
        shortDescription: normalized.shortDescription,
        detailedDescription: normalized.detailedDescription,
        status: normalized.status,
        updatedAt: this.todayIsoDate(),
      };

      this.products = [created, ...this.products];
      return { ...created };
    });
  }

  updateProduct(id: string, input: ProductInput): Observable<Product> {
    return this.respond(() => {
      const index = this.products.findIndex((item) => item.id === id);
      if (index === -1) {
        throw new Error('Selected product could not be found.');
      }

      const normalized = this.normalizeInput(input);
      this.assertUniqueName(normalized.name, id);

      const updated: Product = {
        ...this.products[index],
        name: normalized.name,
        categoryId: normalized.categoryId,
        categoryName: normalized.categoryName,
        shortDescription: normalized.shortDescription,
        detailedDescription: normalized.detailedDescription,
        status: normalized.status,
        updatedAt: this.todayIsoDate(),
      };

      this.products = this.products.map((item) => (item.id === id ? updated : item));
      return { ...updated };
    });
  }

  setProductStatus(id: string, status: ProductStatus): Observable<Product> {
    return this.respond(() => {
      const existing = this.products.find((item) => item.id === id);
      if (!existing) {
        throw new Error('Selected product could not be found.');
      }

      const updated: Product = {
        ...existing,
        status,
        updatedAt: this.todayIsoDate(),
      };

      this.products = this.products.map((item) => (item.id === id ? updated : item));
      return { ...updated };
    });
  }

  private respond<T>(factory: () => T): Observable<T> {
    return of(null).pipe(
      this.mockDelayMs > 0 ? delay(this.mockDelayMs) : (source) => source,
      switchMap(() => {
        try {
          return of(factory());
        } catch (err: unknown) {
          const error = err instanceof Error ? err : new Error('Unexpected product operation error.');
          return throwError(() => error);
        }
      }),
    );
  }

  private normalizeInput(input: ProductInput): ProductInput {
    const name = input.name.trim();
    const categoryId = input.categoryId.trim();
    const categoryName = input.categoryName.trim();
    const shortDescription = input.shortDescription.trim();
    const detailedDescription = input.detailedDescription.trim();

    if (!name) {
      throw new Error('Product name is required.');
    }
    if (!categoryId || !categoryName) {
      throw new Error('Please select an active product category.');
    }
    if (!shortDescription) {
      throw new Error('Short description is required.');
    }
    if (!detailedDescription) {
      throw new Error('Detailed description is required.');
    }

    return {
      name,
      categoryId,
      categoryName,
      shortDescription,
      detailedDescription,
      status: input.status,
    };
  }

  private assertUniqueName(name: string, excludeId?: string): void {
    const target = name.toLowerCase();
    const duplicate = this.products.some(
      (item) => item.id !== excludeId && item.name.toLowerCase() === target,
    );
    if (duplicate) {
      throw new Error(`A product named "${name}" already exists.`);
    }
  }

  private todayIsoDate(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
