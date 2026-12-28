import { inject, Injectable, InjectionToken } from '@angular/core';
import { delay, Observable, of, switchMap, throwError } from 'rxjs';
import {
  CategoryStatus,
  ProductCategory,
  ProductCategoryInput,
} from '../models/product-category.model';

export const CATEGORY_MOCK_DELAY_MS = new InjectionToken<number>('CATEGORY_MOCK_DELAY_MS', {
  providedIn: 'root',
  factory: () => 180,
});

const INITIAL_MOCK_CATEGORIES: readonly ProductCategory[] = [
  {
    id: 'cat-agricultural',
    name: 'Agricultural Commodities',
    description:
      'Bulk grains, oilseeds, pulses, and specialty crop exports sourced for international markets.',
    status: 'active',
    updatedAt: '2026-11-18',
  },
  {
    id: 'cat-energy-fuels',
    name: 'Energy & Fuels',
    description:
      'Refined petroleum products, LNG cargo allocations, and industrial fuel supply chains.',
    status: 'active',
    updatedAt: '2026-11-22',
  },
  {
    id: 'cat-metals-minerals',
    name: 'Metals & Minerals',
    description:
      'Ferrous and non-ferrous metals, industrial ores, and semi-finished metallurgical materials.',
    status: 'active',
    updatedAt: '2026-12-03',
  },
  {
    id: 'cat-industrial-chemicals',
    name: 'Industrial Chemicals',
    description:
      'Bulk chemical feedstocks, polymers, and compliant industrial solvents for manufacturing.',
    status: 'active',
    updatedAt: '2026-12-10',
  },
  {
    id: 'cat-construction-materials',
    name: 'Construction Materials',
    description:
      'Cement clinker, structural steel products, and timber aggregates for infrastructure projects.',
    status: 'inactive',
    updatedAt: '2026-12-15',
  },
];

@Injectable({ providedIn: 'root' })
export class ProductCategoryService {
  private readonly mockDelayMs = inject(CATEGORY_MOCK_DELAY_MS);
  private categories: ProductCategory[] = INITIAL_MOCK_CATEGORIES.map((item) => ({ ...item }));
  private sequence = INITIAL_MOCK_CATEGORIES.length;

  getCategories(simulateError = false): Observable<ProductCategory[]> {
    return this.respond(() => {
      if (simulateError) {
        throw new Error('Unable to load product categories. Please try again.');
      }
      return this.categories.map((item) => ({ ...item }));
    });
  }

  createCategory(input: ProductCategoryInput): Observable<ProductCategory> {
    return this.respond(() => {
      const normalized = this.normalizeInput(input);
      this.assertUniqueName(normalized.name);

      this.sequence += 1;
      const created: ProductCategory = {
        id: `cat-${this.sequence}-${Date.now()}`,
        name: normalized.name,
        description: normalized.description,
        status: normalized.status,
        updatedAt: this.todayIsoDate(),
      };

      this.categories = [created, ...this.categories];
      return { ...created };
    });
  }

  updateCategory(id: string, input: ProductCategoryInput): Observable<ProductCategory> {
    return this.respond(() => {
      const index = this.categories.findIndex((item) => item.id === id);
      if (index === -1) {
        throw new Error('Selected category could not be found.');
      }

      const normalized = this.normalizeInput(input);
      this.assertUniqueName(normalized.name, id);

      const updated: ProductCategory = {
        ...this.categories[index],
        name: normalized.name,
        description: normalized.description,
        status: normalized.status,
        updatedAt: this.todayIsoDate(),
      };

      this.categories = this.categories.map((item) => (item.id === id ? updated : item));
      return { ...updated };
    });
  }

  setCategoryStatus(id: string, status: CategoryStatus): Observable<ProductCategory> {
    return this.respond(() => {
      const existing = this.categories.find((item) => item.id === id);
      if (!existing) {
        throw new Error('Selected category could not be found.');
      }

      const updated: ProductCategory = {
        ...existing,
        status,
        updatedAt: this.todayIsoDate(),
      };

      this.categories = this.categories.map((item) => (item.id === id ? updated : item));
      return { ...updated };
    });
  }

  private respond<T>(factory: () => T): Observable<T> {
    const pipeline$ = of(null).pipe(
      this.mockDelayMs > 0 ? delay(this.mockDelayMs) : (source) => source,
      switchMap(() => {
        try {
          return of(factory());
        } catch (err: unknown) {
          const error = err instanceof Error ? err : new Error('Unexpected category operation error.');
          return throwError(() => error);
        }
      }),
    );
    return pipeline$;
  }

  private normalizeInput(input: ProductCategoryInput): ProductCategoryInput {
    const name = input.name.trim();
    const description = input.description.trim();

    if (!name) {
      throw new Error('Category name is required.');
    }
    if (!description) {
      throw new Error('Category description is required.');
    }

    return {
      name,
      description,
      status: input.status,
    };
  }

  private assertUniqueName(name: string, excludeId?: string): void {
    const target = name.toLowerCase();
    const duplicate = this.categories.some(
      (item) => item.id !== excludeId && item.name.toLowerCase() === target,
    );
    if (duplicate) {
      throw new Error(`A category named "${name}" already exists.`);
    }
  }

  private todayIsoDate(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
