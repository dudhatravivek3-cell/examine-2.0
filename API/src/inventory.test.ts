import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { Types } from 'mongoose';
import { createApp } from './app.js';
import { InventoryBatch } from './models/inventory-batch.model.js';
import { calculateAvailabilityStatus } from './services/availability.service.js';
import {
  createInventoryBatch,
  getAllProductInventorySummaries,
  getProductBatchesWithSummary,
  InventoryBatchRecord,
  InventoryBatchRepository,
  listInventoryBatches,
  ProductSummaryRef,
  setInventoryBatchStatus,
  updateInventoryBatch,
} from './services/inventory-batch.service.js';
import { AppError } from './utils/app-error.js';
import { signAccessToken } from './utils/jwt.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

function createInMemoryInventoryRepo(
  products: readonly ProductSummaryRef[],
): InventoryBatchRepository {
  let items: InventoryBatchRecord[] = [];
  let counter = 0;

  return {
    async findProductById(id) {
      return products.find((p) => p.id === id) ?? null;
    },

    async listAllProducts() {
      return [...products];
    },

    async list({ search, productId, isActive, page, limit }) {
      const q = search.trim().toLowerCase();
      const filtered = items
        .filter((item) => {
          if (productId && item.productId !== productId) {
            return false;
          }
          if (isActive !== undefined && item.isActive !== isActive) {
            return false;
          }
          if (!q) {
            return true;
          }
          return (
            item.batchNumber.toLowerCase().includes(q) ||
            item.remarks.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => b.entryDate.getTime() - a.entryDate.getTime());

      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit),
        total: filtered.length,
      };
    },

    async findById(id) {
      return items.find((item) => item.id === id) ?? null;
    },

    async findConflict(batchNumber, excludeId) {
      const target = batchNumber.toLowerCase();
      return (
        items.find(
          (item) => item.id !== excludeId && item.batchNumber.toLowerCase() === target,
        ) ?? null
      );
    },

    async create(data) {
      counter += 1;
      const product = products.find((p) => p.id === data.productId);
      const now = new Date(Date.UTC(2026, 11, 28, 10, counter, 0));
      const record: InventoryBatchRecord = {
        id: `507f1f77bcf86cd7994392${String(counter).padStart(2, '0')}`,
        productId: data.productId,
        productName: product?.name ?? 'Unknown',
        batchNumber: data.batchNumber,
        initialPcs: data.initialPcs,
        initialCarats: data.initialCarats,
        availablePcs: data.availablePcs,
        availableCarats: data.availableCarats,
        entryDate: data.entryDate,
        isActive: data.isActive,
        remarks: data.remarks,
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
      const product = products.find((p) => p.id === data.productId);
      const updated: InventoryBatchRecord = {
        ...existing,
        ...data,
        productName: product?.name ?? existing.productName,
        updatedAt: new Date(Date.UTC(2026, 11, 28, 12, 0, 0)),
      };
      items = items.map((item) => (item.id === id ? updated : item));
      return updated;
    },

    async updateStatusById(id, isActive) {
      const existing = items.find((item) => item.id === id);
      if (!existing) {
        return null;
      }
      const updated: InventoryBatchRecord = {
        ...existing,
        isActive,
        updatedAt: new Date(Date.UTC(2026, 11, 28, 13, 0, 0)),
      };
      items = items.map((item) => (item.id === id ? updated : item));
      return updated;
    },

    async getSummariesByProductIds(productIds) {
      const targets =
        productIds && productIds.length > 0
          ? products.filter((p) => productIds.includes(p.id))
          : products;

      return targets.map((product) => {
        const productBatches = items.filter((b) => b.productId === product.id);
        return {
          productId: product.id,
          productName: product.name,
          totalInitialPcs: productBatches.reduce((sum, b) => sum + b.initialPcs, 0),
          totalInitialCarats: productBatches.reduce((sum, b) => sum + b.initialCarats, 0),
          totalAvailablePcs: productBatches.reduce((sum, b) => sum + b.availablePcs, 0),
          totalAvailableCarats: productBatches.reduce((sum, b) => sum + b.availableCarats, 0),
          activeBatchCount: productBatches.filter((b) => b.isActive).length,
          inactiveBatchCount: productBatches.filter((b) => !b.isActive).length,
        };
      });
    },
  };
}

describe('Inventory Batch Management & Public Availability', () => {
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

  it('should compute public availability statuses centrally', () => {
    assert.equal(calculateAvailabilityStatus(true, false), 'available');
    assert.equal(calculateAvailabilityStatus(true, true), 'available');
    assert.equal(calculateAvailabilityStatus(false, true), 'available_on_request');
    assert.equal(calculateAvailabilityStatus(false, false), 'currently_unavailable');
  });

  it('InventoryBatch model should validate non-negative integer PCS and id serialization', async () => {
    const valid = new InventoryBatch({
      productId: new Types.ObjectId('507f1f77bcf86cd799439101'),
      batchNumber: 'BATCH-GN-001',
      initialPcs: 100,
      initialCarats: 250.5,
      availablePcs: 75,
      availableCarats: 180.25,
      entryDate: new Date('2026-12-28'),
      remarks: 'Initial export lot',
    });

    await valid.validate();
    assert.equal(valid.isActive, true);
    const json = valid.toJSON() as unknown as Record<string, unknown>;
    assert.ok(json['id']);
    assert.equal(json['_id'], undefined);

    const fractionalPcs = new InventoryBatch({
      productId: new Types.ObjectId('507f1f77bcf86cd799439101'),
      batchNumber: 'BATCH-GN-002',
      initialPcs: 10.5,
      initialCarats: 10,
      availablePcs: 5,
      availableCarats: 5,
      entryDate: new Date('2026-12-28'),
    });
    await assert.rejects(() => fractionalPcs.validate());
  });

  it('should enforce auth, role authorization, and validation on /api/admin/inventory', async () => {
    const unauth = await fetch(`${baseUrl}/api/admin/inventory/batches`);
    assert.equal(unauth.status, 401);

    const editorToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439099', email: 'editor@examine.example', role: 'editor' },
      { secret: TEST_JWT_SECRET },
    );
    const forbidden = await fetch(`${baseUrl}/api/admin/inventory/batches`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${editorToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        productId: '507f1f77bcf86cd799439101',
        batchNumber: 'B-001',
        initialPcs: 10,
        initialCarats: 5,
        availablePcs: 10,
        availableCarats: 5,
        entryDate: '2026-12-28',
      }),
    });
    assert.equal(forbidden.status, 403);

    const adminToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439001', email: 'admin@examine.example', role: 'admin' },
      { secret: TEST_JWT_SECRET },
    );

    const badQty = await fetch(`${baseUrl}/api/admin/inventory/batches`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${adminToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        productId: '507f1f77bcf86cd799439101',
        batchNumber: 'B-001',
        initialPcs: -1,
        initialCarats: 5,
        availablePcs: 10,
        availableCarats: 5,
        entryDate: 'not-a-date',
      }),
    });
    assert.equal(badQty.status, 400);
  });

  it('service should support CRUD, quantity bounds, duplicate rejection, summaries, and filtering', async () => {
    const productA: ProductSummaryRef = { id: '507f1f77bcf86cd799439101', name: 'Groundnuts' };
    const productB: ProductSummaryRef = { id: '507f1f77bcf86cd799439102', name: 'Sesame Seeds' };
    const repo = createInMemoryInventoryRepo([productA, productB]);

    await assert.rejects(
      () =>
        createInventoryBatch(
          {
            productId: productA.id,
            batchNumber: 'B-BAD',
            initialPcs: 10,
            initialCarats: 20,
            availablePcs: 15,
            availableCarats: 10,
            entryDate: '2026-12-28',
          },
          repo,
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 400,
    );

    await assert.rejects(
      () =>
        createInventoryBatch(
          {
            productId: '507f1f77bcf86cd799439999',
            batchNumber: 'B-MISS',
            initialPcs: 10,
            initialCarats: 20,
            availablePcs: 5,
            availableCarats: 10,
            entryDate: '2026-12-28',
          },
          repo,
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 400,
    );

    const b1 = await createInventoryBatch(
      {
        productId: productA.id,
        batchNumber: 'GN-2026-001',
        initialPcs: 100,
        initialCarats: 500.5,
        availablePcs: 80,
        availableCarats: 400.25,
        entryDate: '2026-12-20',
        remarks: 'Primary lot',
      },
      repo,
    );

    await assert.rejects(
      () =>
        createInventoryBatch(
          {
            productId: productA.id,
            batchNumber: 'gn-2026-001',
            initialPcs: 10,
            initialCarats: 10,
            availablePcs: 10,
            availableCarats: 10,
            entryDate: '2026-12-21',
          },
          repo,
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 409,
    );

    const b2 = await createInventoryBatch(
      {
        productId: productA.id,
        batchNumber: 'GN-2026-002',
        initialPcs: 50,
        initialCarats: 200,
        availablePcs: 50,
        availableCarats: 200,
        entryDate: '2026-12-22',
        isActive: false,
      },
      repo,
    );

    const summaries = await getAllProductInventorySummaries(repo);
    const groundnutSummary = summaries.find((s) => s.productId === productA.id);
    assert.ok(groundnutSummary);
    assert.equal(groundnutSummary.totalInitialPcs, 150);
    assert.equal(groundnutSummary.totalInitialCarats, 700.5);
    assert.equal(groundnutSummary.totalAvailablePcs, 130);
    assert.equal(groundnutSummary.totalAvailableCarats, 600.25);
    assert.equal(groundnutSummary.activeBatchCount, 1);
    assert.equal(groundnutSummary.inactiveBatchCount, 1);

    const listPage = await listInventoryBatches({ search: 'GN-2026', status: 'active' }, repo);
    assert.equal(listPage.items.length, 1);
    assert.equal(listPage.items[0]?.id, b1.id);

    await updateInventoryBatch(
      b1.id,
      {
        productId: productA.id,
        batchNumber: 'GN-2026-001',
        initialPcs: 100,
        initialCarats: 500.5,
        availablePcs: 60,
        availableCarats: 300,
        entryDate: '2026-12-20',
        remarks: 'Adjusted after dispatch',
      },
      repo,
    );

    await setInventoryBatchStatus(b2.id, true, repo);
    const productWise = await getProductBatchesWithSummary(productA.id, {}, repo);
    assert.equal(productWise.items.length, 2);
    assert.equal(productWise.summary.activeBatchCount, 2);
    assert.equal(productWise.summary.totalAvailablePcs, 110);
  });
});
