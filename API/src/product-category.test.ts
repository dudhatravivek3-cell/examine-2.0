import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from './app.js';
import { ProductCategory } from './models/product-category.model.js';
import {
  createProductCategory,
  getProductCategoryById,
  listProductCategories,
  ProductCategoryRecord,
  ProductCategoryRepository,
  setProductCategoryStatus,
  slugifyCategoryName,
  updateProductCategory,
} from './services/product-category.service.js';
import { AppError } from './utils/app-error.js';
import { signAccessToken } from './utils/jwt.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

function createInMemoryCategoryRepository(
  seed: readonly ProductCategoryRecord[] = [],
): ProductCategoryRepository {
  let items: ProductCategoryRecord[] = seed.map((item) => ({ ...item }));
  let counter = seed.length;

  return {
    async list({ search, isActive, page, limit }) {
      const normalized = search.trim().toLowerCase();
      const filtered = items
        .filter((item) => {
          if (isActive !== undefined && item.isActive !== isActive) {
            return false;
          }
          if (!normalized) {
            return true;
          }
          return (
            item.name.toLowerCase().includes(normalized) ||
            item.slug.toLowerCase().includes(normalized) ||
            item.description.toLowerCase().includes(normalized)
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
      const now = new Date(Date.UTC(2026, 11, 28, 10, counter, 0));
      const record: ProductCategoryRecord = {
        id: `507f1f77bcf86cd7994390${String(counter).padStart(2, '0')}`,
        name: data.name,
        slug: data.slug,
        description: data.description,
        isActive: data.isActive,
        createdAt: now,
        updatedAt: now,
      };
      items = [record, ...items];
      return record;
    },

    async updateById(id, data) {
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) {
        return null;
      }
      const existing = items[index]!;
      const updated: ProductCategoryRecord = {
        ...existing,
        name: data.name,
        slug: data.slug,
        description: data.description,
        isActive: data.isActive ?? existing.isActive,
        updatedAt: new Date(Date.UTC(2026, 11, 28, 11, 0, 0)),
      };
      items = items.map((item) => (item.id === id ? updated : item));
      return updated;
    },

    async updateStatusById(id, isActive) {
      const existing = items.find((item) => item.id === id);
      if (!existing) {
        return null;
      }
      const updated: ProductCategoryRecord = {
        ...existing,
        isActive,
        updatedAt: new Date(Date.UTC(2026, 11, 28, 12, 0, 0)),
      };
      items = items.map((item) => (item.id === id ? updated : item));
      return updated;
    },
  };
}

describe('Product Category Management API', () => {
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

  it('ProductCategory model should enforce schema defaults, slug format, and id serialization', async () => {
    const validDoc = new ProductCategory({
      name: '  Groundnuts  ',
      slug: 'groundnuts',
      description: 'Export-grade raw and blanched groundnuts.',
    });

    await validDoc.validate();
    assert.equal(validDoc.isActive, true);

    const json = validDoc.toJSON() as unknown as Record<string, unknown>;
    assert.ok(json['id']);
    assert.equal(json['_id'], undefined);
    assert.equal(json['name'], 'Groundnuts');
    assert.equal(json['slug'], 'groundnuts');

    const invalidSlugDoc = new ProductCategory({
      name: 'Groundnuts',
      slug: 'invalid slug!',
      description: 'Valid description text.',
    });
    await assert.rejects(() => invalidSlugDoc.validate());
  });

  it('should reject unauthenticated category requests and enforce role authorization', async () => {
    const endpoints: Array<{ method: string; path: string; body?: unknown }> = [
      { method: 'GET', path: '/api/admin/categories' },
      { method: 'GET', path: '/api/admin/categories/507f1f77bcf86cd799439011' },
      {
        method: 'POST',
        path: '/api/admin/categories',
        body: { name: 'Groundnuts', description: 'Export-grade groundnuts.' },
      },
      {
        method: 'PUT',
        path: '/api/admin/categories/507f1f77bcf86cd799439011',
        body: { name: 'Groundnuts', description: 'Updated groundnuts.' },
      },
      {
        method: 'PATCH',
        path: '/api/admin/categories/507f1f77bcf86cd799439011/status',
        body: { isActive: false },
      },
    ];

    for (const endpoint of endpoints) {
      const response = await fetch(`${baseUrl}${endpoint.path}`, {
        method: endpoint.method,
        headers: endpoint.body ? { 'content-type': 'application/json' } : undefined,
        body: endpoint.body ? JSON.stringify(endpoint.body) : undefined,
      });
      assert.equal(response.status, 401);
    }

    const editorToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439099', email: 'editor@examine.example', role: 'editor' },
      { secret: TEST_JWT_SECRET },
    );

    const writeRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${editorToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'Groundnuts', description: 'Export-grade groundnuts.' }),
    });
    assert.equal(writeRes.status, 403);
  });

  it('should validate invalid Mongo IDs, query filters, and category body payloads', async () => {
    const adminToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439001', email: 'admin@examine.example', role: 'admin' },
      { secret: TEST_JWT_SECRET },
    );

    const invalidIdRes = await fetch(`${baseUrl}/api/admin/categories/not-an-object-id`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(invalidIdRes.status, 400);
    const invalidIdBody = (await invalidIdRes.json()) as {
      success: boolean;
      error: { code: string; details: Array<{ field: string }> };
    };
    assert.equal(invalidIdBody.error.code, 'VALIDATION_ERROR');
    assert.equal(invalidIdBody.error.details[0]?.field, 'params.id');

    const invalidQueryRes = await fetch(
      `${baseUrl}/api/admin/categories?status=archived&page=0&limit=500`,
      {
        headers: { authorization: `Bearer ${adminToken}` },
      },
    );
    assert.equal(invalidQueryRes.status, 400);

    const invalidBodyRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${adminToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'A', description: 'bad' }),
    });
    assert.equal(invalidBodyRes.status, 400);

    const invalidStatusPatchRes = await fetch(
      `${baseUrl}/api/admin/categories/507f1f77bcf86cd799439011/status`,
      {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({}),
      },
    );
    assert.equal(invalidStatusPatchRes.status, 400);
  });

  it('service should support CRUD, slug generation, duplicate rejection, search, status filters, and pagination', async () => {
    assert.equal(slugifyCategoryName('  Oilseeds & Groundnuts!  '), 'oilseeds-groundnuts');

    const repo = createInMemoryCategoryRepository();

    const groundnuts = await createProductCategory(
      {
        name: 'Groundnuts',
        description: 'Export-grade raw and blanched groundnuts.',
      },
      repo,
    );
    assert.equal(groundnuts.slug, 'groundnuts');
    assert.equal(groundnuts.isActive, true);

    await createProductCategory(
      {
        name: 'Spices & Herbs',
        description: 'Whole and milled export spices.',
      },
      repo,
    );
    await createProductCategory(
      {
        name: 'Industrial Minerals',
        description: 'Processed bulk industrial minerals.',
        isActive: false,
      },
      repo,
    );

    await assert.rejects(
      () =>
        createProductCategory(
          {
            name: 'groundnuts',
            description: 'Duplicate case-insensitive name should fail.',
          },
          repo,
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 409,
    );

    const page1 = await listProductCategories({ page: 1, limit: 2 }, repo);
    assert.equal(page1.items.length, 2);
    assert.equal(page1.meta.total, 3);
    assert.equal(page1.meta.totalPages, 2);
    assert.equal(page1.meta.hasNextPage, true);
    assert.equal(page1.meta.hasPrevPage, false);

    const searchResult = await listProductCategories({ search: 'Ground' }, repo);
    assert.equal(searchResult.items.length, 1);
    assert.equal(searchResult.items[0]?.id, groundnuts.id);

    const inactiveList = await listProductCategories({ status: 'inactive' }, repo);
    assert.equal(inactiveList.items.length, 1);
    assert.equal(inactiveList.items[0]?.name, 'Industrial Minerals');

    const updated = await updateProductCategory(
      groundnuts.id,
      {
        name: 'Groundnuts',
        description: 'Bold and Java grade groundnuts for international export.',
      },
      repo,
    );
    assert.equal(updated.description, 'Bold and Java grade groundnuts for international export.');

    const deactivated = await setProductCategoryStatus(groundnuts.id, false, repo);
    assert.equal(deactivated.isActive, false);

    const reactivated = await setProductCategoryStatus(groundnuts.id, true, repo);
    assert.equal(reactivated.isActive, true);

    const fetched = await getProductCategoryById(groundnuts.id, repo);
    assert.equal(fetched.id, groundnuts.id);

    await assert.rejects(
      () => getProductCategoryById('507f1f77bcf86cd7994390aa', repo),
      (err: unknown) => err instanceof AppError && err.statusCode === 404,
    );
  });
});
