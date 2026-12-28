import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { Types } from 'mongoose';
import { createApp } from './app.js';
import { createInMemoryRateLimiter } from './middleware/rate-limit.middleware.js';
import { ProductInquiry } from './models/product-inquiry.model.js';
import {
  createProductInquiry,
  getProductInquiryById,
  listProductInquiries,
  ProductInquiryRecord,
  ProductInquiryRepository,
  setProductInquiryStatus,
} from './services/product-inquiry.service.js';
import { AppError } from './utils/app-error.js';
import { signAccessToken } from './utils/jwt.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

function createInMemoryInquiryRepo(
  publishedProducts: readonly { id: string; name: string }[],
): ProductInquiryRepository {
  let items: ProductInquiryRecord[] = [];
  let counter = 0;

  return {
    async findPublishedProductById(id) {
      return publishedProducts.find((p) => p.id === id) ?? null;
    },
    async existsByReferenceCode(code) {
      return items.some((i) => i.referenceCode === code);
    },
    async create(data) {
      counter += 1;
      const now = new Date(Date.UTC(2026, 11, 28, 10, counter, 0));
      const record: ProductInquiryRecord = {
        id: `507f1f77bcf86cd7994393${String(counter).padStart(2, '0')}`,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      items = [record, ...items];
      return record;
    },
    async list({ search, status, productId, page, limit }) {
      const q = search.trim().toLowerCase();
      const filtered = items.filter((item) => {
        if (status && item.status !== status) return false;
        if (productId && item.productId !== productId) return false;
        if (!q) return true;
        return (
          item.referenceCode.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q) ||
          item.productName.toLowerCase().includes(q)
        );
      });
      const start = (page - 1) * limit;
      return { items: filtered.slice(start, start + limit), total: filtered.length };
    },
    async findById(id) {
      return items.find((item) => item.id === id) ?? null;
    },
    async updateStatusById(id, status) {
      const existing = items.find((item) => item.id === id);
      if (!existing) return null;
      const updated: ProductInquiryRecord = { ...existing, status, updatedAt: new Date() };
      items = items.map((item) => (item.id === id ? updated : item));
      return updated;
    },
  };
}

describe('Product Inquiry & Rate Limiting API', () => {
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

  it('ProductInquiry model should validate required fields and serialize id', async () => {
    const doc = new ProductInquiry({
      referenceCode: 'INQ-20261228-ABC123',
      productId: new Types.ObjectId('507f1f77bcf86cd799439101'),
      productName: 'Groundnuts',
      name: 'Alex Trader',
      company: 'Global Foods Ltd',
      email: 'alex@example.com',
      phone: '+1 555 010 2030',
      country: 'United Kingdom',
      quantity: 25,
      unit: 'MT',
      message: 'Please share export schedule.',
    });

    await doc.validate();
    assert.equal(doc.status, 'new');
    const json = doc.toJSON() as unknown as Record<string, unknown>;
    assert.ok(json['id']);
    assert.equal(json['_id'], undefined);
  });

  it('should validate inquiry input, block honeypot spam, and protect admin inquiry routes', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/inquiries`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        productId: 'bad-id',
        name: 'A',
        email: 'not-email',
        phone: '12',
        country: 'X',
        quantity: 0,
        unit: '',
      }),
    });
    assert.equal(invalidRes.status, 400);

    const botRes = await fetch(`${baseUrl}/api/inquiries`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        productId: '507f1f77bcf86cd799439101',
        name: 'Spam Bot',
        email: 'bot@example.com',
        phone: '+1555123456',
        country: 'US',
        quantity: 10,
        unit: 'MT',
        website: 'http://spam.example',
      }),
    });
    assert.equal(botRes.status, 400);

    const unauthAdmin = await fetch(`${baseUrl}/api/admin/inquiries`);
    assert.equal(unauthAdmin.status, 401);

    const editorToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439099', email: 'editor@examine.example', role: 'editor' },
      { secret: TEST_JWT_SECRET },
    );
    const forbiddenPatch = await fetch(
      `${baseUrl}/api/admin/inquiries/507f1f77bcf86cd799439301/status`,
      {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${editorToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ status: 'reviewed' }),
      },
    );
    assert.equal(forbiddenPatch.status, 403);
  });

  it('rate limiter should return 429 once limit is exceeded', async () => {
    const miniApp = express();
    miniApp.post(
      '/limited',
      createInMemoryRateLimiter({ windowMs: 60_000, maxRequests: 2 }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    const miniServer = http.createServer(miniApp);
    await new Promise<void>((r) => miniServer.listen(0, '127.0.0.1', r));
    const addr = miniServer.address();
    assert.ok(addr && typeof addr === 'object');
    const url = `http://127.0.0.1:${addr.port}/limited`;

    try {
      assert.equal((await fetch(url, { method: 'POST' })).status, 200);
      assert.equal((await fetch(url, { method: 'POST' })).status, 200);
      assert.equal((await fetch(url, { method: 'POST' })).status, 429);
    } finally {
      await new Promise<void>((resolve, reject) =>
        miniServer.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });

  it('service should create unique references for published products only and support admin review', async () => {
    const repo = createInMemoryInquiryRepo([
      { id: '507f1f77bcf86cd799439101', name: 'Groundnuts' },
    ]);

    await assert.rejects(
      () =>
        createProductInquiry(
          {
            productId: '507f1f77bcf86cd799439999',
            name: 'Buyer One',
            email: 'buyer@example.com',
            phone: '+44 20 7946 0958',
            country: 'UK',
            quantity: 20,
            unit: 'MT',
          },
          repo,
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 400,
    );

    const receipt1 = await createProductInquiry(
      {
        productId: '507f1f77bcf86cd799439101',
        name: 'Buyer One',
        company: 'North Trade',
        email: 'BUYER@example.com',
        phone: '+44 20 7946 0958',
        country: 'United Kingdom',
        quantity: 20,
        unit: 'MT',
        message: 'Looking for Q1 delivery.',
      },
      repo,
    );
    assert.match(receipt1.referenceCode, /^INQ-\d{8}-[0-9A-F]{6}$/);

    const receipt2 = await createProductInquiry(
      {
        productId: '507f1f77bcf86cd799439101',
        name: 'Buyer Two',
        email: 'buyer2@example.com',
        phone: '+49 30 123456',
        country: 'Germany',
        quantity: 10,
        unit: 'MT',
      },
      repo,
    );
    assert.notEqual(receipt1.referenceCode, receipt2.referenceCode);

    const list = await listProductInquiries({ search: receipt1.referenceCode }, repo);
    assert.equal(list.items.length, 1);
    const id = list.items[0]!.id;

    const updated = await setProductInquiryStatus(id, 'reviewed', repo);
    assert.equal(updated.status, 'reviewed');

    const details = await getProductInquiryById(id, repo);
    assert.equal(details.email, 'buyer@example.com');
    assert.equal(details.status, 'reviewed');
  });
});
