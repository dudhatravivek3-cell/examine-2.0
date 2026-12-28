import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { Types } from 'mongoose';
import { createApp } from './app.js';
import { Product } from './models/product.model.js';
import {
  CategorySummaryForProduct,
  createProduct,
  getProductById,
  listProducts,
  ProductRecord,
  ProductRepository,
  setProductStatus,
  slugifyProductName,
  updateProduct,
} from './services/product.service.js';
import { AppError } from './utils/app-error.js';
import { signAccessToken } from './utils/jwt.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

function createInMemoryProductRepository(
  categories: readonly CategorySummaryForProduct[],
): ProductRepository {
  let items: ProductRecord[] = [];
  let counter = 0;

  return {
    async findCategoryById(id) {
      return categories.find((cat) => cat.id === id) ?? null;
    },

    async list({ search, categoryId, status, page, limit }) {
      const query = search.trim().toLowerCase();
      const filtered = items
        .filter((item) => {
          if (categoryId && item.categoryId !== categoryId) {
            return false;
          }
          if (status && item.status !== status) {
            return false;
          }
          if (!query) {
            return true;
          }
          return (
            item.name.toLowerCase().includes(query) ||
            item.slug.toLowerCase().includes(query) ||
            item.shortDescription.toLowerCase().includes(query)
          );
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit),
        total: filtered.length,
      };
    },

    async findById(id) {
      return items.find((item) => item.id === id) ?? null;
    },

    async findConflict(name, slug, excludeId) {
      const targetName = name.toLowerCase();
      const targetSlug = slug.toLowerCase();
      return (
        items.find(
          (item) =>
            item.id !== excludeId &&
            (item.name.toLowerCase() === targetName || item.slug.toLowerCase() === targetSlug),
        ) ?? null
      );
    },

    async create(data) {
      counter += 1;
      const category = categories.find((cat) => cat.id === data.categoryId);
      const now = new Date(Date.UTC(2026, 11, 28, 10, counter, 0));
      const record: ProductRecord = {
        id: `507f1f77bcf86cd7994391${String(counter).padStart(2, '0')}`,
        name: data.name,
        slug: data.slug,
        categoryId: data.categoryId,
        categoryName: category?.name ?? 'Unknown',
        shortDescription: data.shortDescription,
        detailedDescription: data.detailedDescription,
        status: data.status,
        availableOnRequest: data.availableOnRequest,
        specifications: data.specifications,
        images: data.images,
        documents: data.documents,
        createdAt: now,
        updatedAt: now,
      };
      items = [record, ...items];
      return record;
    },

    async updateById(id, data) {
      const existing = items.find((item) => item.id === id);
      if (!existing) {
        return null;
      }
      const category = categories.find((cat) => cat.id === data.categoryId);
      const updated: ProductRecord = {
        ...existing,
        name: data.name,
        slug: data.slug,
        categoryId: data.categoryId,
        categoryName: category?.name ?? existing.categoryName,
        shortDescription: data.shortDescription,
        detailedDescription: data.detailedDescription,
        status: data.status,
        availableOnRequest: data.availableOnRequest,
        specifications: data.specifications,
        images: data.images,
        documents: data.documents,
        updatedAt: new Date(Date.UTC(2026, 11, 28, 12, 0, 0)),
      };
      items = items.map((item) => (item.id === id ? updated : item));
      return updated;
    },

    async updateStatusById(id, status) {
      const existing = items.find((item) => item.id === id);
      if (!existing) {
        return null;
      }
      const updated: ProductRecord = {
        ...existing,
        status,
        updatedAt: new Date(Date.UTC(2026, 11, 28, 13, 0, 0)),
      };
      items = items.map((item) => (item.id === id ? updated : item));
      return updated;
    },
  };
}

describe('Product Management API', () => {
  let server: http.Server;
  let baseUrl: string;
  let previousSecret: string | undefined;

  before(async () => {
    previousSecret = process.env['JWT_SECRET'];
    process.env['JWT_SECRET'] = TEST_JWT_SECRET;

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    if (previousSecret === undefined) {
      delete process.env['JWT_SECRET'];
    } else {
      process.env['JWT_SECRET'] = previousSecret;
    }

    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('Product model should validate generic fields, specifications, and media references', async () => {
    const validDoc = new Product({
      name: '  Groundnuts  ',
      slug: 'groundnuts',
      categoryId: new Types.ObjectId('507f1f77bcf86cd799439011'),
      shortDescription: 'Export-grade raw and blanched groundnuts.',
      detailedDescription:
        'Cleaned, sorted, and export-packed groundnut lots prepared for international buyers.',
      specifications: [
        {
          key: 'moisture_content',
          label: 'Moisture Content',
          fieldType: 'number',
          unit: '%',
          required: true,
          displayOrder: 1,
          options: [],
          value: 7.5,
        },
      ],
      images: [
        {
          fileId: '11111111-1111-4111-8111-111111111111.png',
          category: 'images',
          title: 'Primary Photo',
          mimeType: 'image/png',
          sizeBytes: 2048,
          storedAt: '2026-12-28T10:00:00.000Z',
          displayOrder: 0,
        },
      ],
      documents: [
        {
          fileId: '22222222-2222-4222-8222-222222222222.pdf',
          category: 'documents',
          title: 'Product Spec Sheet',
          mimeType: 'application/pdf',
          sizeBytes: 4096,
          storedAt: '2026-12-28T10:01:00.000Z',
          displayOrder: 0,
        },
      ],
    });

    await validDoc.validate();
    assert.equal(validDoc.status, 'draft');

    const json = validDoc.toJSON() as unknown as Record<string, unknown>;
    assert.ok(json['id']);
    assert.equal(json['_id'], undefined);
    assert.equal(json['name'], 'Groundnuts');
  });

  it('should enforce authentication, role checks, and payload validation on /api/admin/products', async () => {
    const unauth = await fetch(`${baseUrl}/api/admin/products`);
    assert.equal(unauth.status, 401);

    const editorToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439099', email: 'editor@examine.example', role: 'editor' },
      { secret: TEST_JWT_SECRET },
    );
    const forbiddenRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${editorToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Groundnuts',
        categoryId: '507f1f77bcf86cd799439011',
        shortDescription: 'Export groundnuts.',
        detailedDescription: 'Export-grade groundnut lots.',
      }),
    });
    assert.equal(forbiddenRes.status, 403);

    const adminToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439001', email: 'admin@examine.example', role: 'admin' },
      { secret: TEST_JWT_SECRET },
    );

    const badIdRes = await fetch(`${baseUrl}/api/admin/products/invalid-id`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(badIdRes.status, 400);

    const badSpecRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${adminToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Groundnuts',
        categoryId: '507f1f77bcf86cd799439011',
        shortDescription: 'Export groundnuts.',
        detailedDescription: 'Detailed description for export groundnuts.',
        specifications: [
          {
            label: 'Grade',
            fieldType: 'select',
            options: [],
          },
        ],
      }),
    });
    assert.equal(badSpecRes.status, 400);

    const badMediaRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${adminToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Groundnuts',
        categoryId: '507f1f77bcf86cd799439011',
        shortDescription: 'Export groundnuts.',
        detailedDescription: 'Detailed description for export groundnuts.',
        images: [
          {
            fileId: '../secret.png',
            category: 'images',
            mimeType: 'image/png',
            sizeBytes: 100,
            storedAt: '2026-12-28T10:00:00.000Z',
          },
        ],
      }),
    });
    assert.equal(badMediaRes.status, 400);
  });

  it('service should enforce active category, CRUD, specs ordering, media refs, filters, and pagination', async () => {
    assert.equal(slugifyProductName('  Bold Groundnuts 50/60  '), 'bold-groundnuts-50-60');

    const activeCat: CategorySummaryForProduct = {
      id: '507f1f77bcf86cd799439011',
      name: 'Agricultural Commodities',
      isActive: true,
    };
    const inactiveCat: CategorySummaryForProduct = {
      id: '507f1f77bcf86cd799439012',
      name: 'Legacy Inactive',
      isActive: false,
    };
    const repo = createInMemoryProductRepository([activeCat, inactiveCat]);

    await assert.rejects(
      () =>
        createProduct(
          {
            name: 'Blocked Product',
            categoryId: inactiveCat.id,
            shortDescription: 'Uses inactive category.',
            detailedDescription: 'Should fail validation because category is inactive.',
          },
          repo,
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 400,
    );

    const created = await createProduct(
      {
        name: 'Groundnuts',
        categoryId: activeCat.id,
        shortDescription: 'Export-grade raw and blanched groundnuts.',
        detailedDescription:
          'Cleaned and sorted groundnut lots prepared for international export buyers.',
        status: 'draft',
        specifications: [
          {
            label: 'Grade',
            fieldType: 'select',
            required: true,
            displayOrder: 2,
            options: ['Bold', 'Java'],
            value: 'Bold',
          },
          {
            label: 'Moisture Content',
            fieldType: 'number',
            unit: '%',
            required: true,
            displayOrder: 1,
          },
        ],
        images: [
          {
            fileId: '11111111-1111-4111-8111-111111111111.png',
            category: 'images',
            title: 'Bagged Lot',
            mimeType: 'image/png',
            sizeBytes: 2048,
            storedAt: '2026-12-28T10:00:00.000Z',
            displayOrder: 0,
          },
        ],
        documents: [
          {
            fileId: '22222222-2222-4222-8222-222222222222.pdf',
            category: 'documents',
            title: 'Quality Sheet',
            mimeType: 'application/pdf',
            sizeBytes: 4096,
            storedAt: '2026-12-28T10:00:00.000Z',
            displayOrder: 0,
          },
        ],
      },
      repo,
    );

    assert.equal(created.slug, 'groundnuts');
    assert.equal(created.categoryName, 'Agricultural Commodities');
    assert.equal(created.specifications[0]?.key, 'moisture_content');
    assert.equal(created.specifications[1]?.key, 'grade');
    assert.equal(created.images.length, 1);
    assert.equal(created.documents.length, 1);

    await assert.rejects(
      () =>
        createProduct(
          {
            name: 'groundnuts',
            categoryId: activeCat.id,
            shortDescription: 'Duplicate product check.',
            detailedDescription: 'Should reject case-insensitive duplicate name.',
          },
          repo,
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 409,
    );

    await createProduct(
      {
        name: 'Sesame Seeds',
        categoryId: activeCat.id,
        shortDescription: 'Natural white sesame seeds.',
        detailedDescription: 'Export-grade hulled and natural sesame seed lots.',
        status: 'published',
      },
      repo,
    );

    const page1 = await listProducts({ page: 1, limit: 1 }, repo);
    assert.equal(page1.items.length, 1);
    assert.equal(page1.meta.total, 2);
    assert.equal(page1.meta.totalPages, 2);
    assert.equal(page1.meta.hasNextPage, true);

    const searched = await listProducts({ search: 'Ground', status: 'draft' }, repo);
    assert.equal(searched.items.length, 1);
    assert.equal(searched.items[0]?.id, created.id);

    const updated = await updateProduct(
      created.id,
      {
        name: 'Groundnuts',
        categoryId: activeCat.id,
        shortDescription: 'Updated export groundnuts summary.',
        detailedDescription: 'Updated detailed specification summary for groundnuts.',
        status: 'published',
        specifications: created.specifications,
        images: created.images,
        documents: created.documents,
      },
      repo,
    );
    assert.equal(updated.status, 'published');
    assert.equal(updated.shortDescription, 'Updated export groundnuts summary.');

    const archived = await setProductStatus(created.id, 'archived', repo);
    assert.equal(archived.status, 'archived');

    const fetched = await getProductById(created.id, repo);
    assert.equal(fetched.status, 'archived');
  });
});
