import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from './app.js';
import { ShipmentInquiry } from './models/shipment-inquiry.model.js';
import {
  createShipmentInquiry,
  getShipmentInquiryById,
  listShipmentInquiries,
  ShipmentInquiryRecord,
  ShipmentInquiryRepository,
  updateShipmentInquiry,
} from './services/shipment-inquiry.service.js';
import { signAccessToken } from './utils/jwt.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

function createInMemoryShipmentRepo(): ShipmentInquiryRepository {
  let items: ShipmentInquiryRecord[] = [];
  let counter = 0;

  return {
    async existsByReferenceCode(code) {
      return items.some((i) => i.referenceCode === code);
    },
    async create(data) {
      counter += 1;
      const now = new Date(Date.UTC(2026, 11, 28, 12, counter, 0));
      const record: ShipmentInquiryRecord = {
        id: `507f1f77bcf86cd7994394${String(counter).padStart(2, '0')}`,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      items = [record, ...items];
      return record;
    },
    async list({ search, status, country, page, limit }) {
      const q = search.trim().toLowerCase();
      const c = country.trim().toLowerCase();
      const filtered = items.filter((item) => {
        if (status && item.status !== status) return false;
        if (c && item.country.toLowerCase() !== c) return false;
        if (!q) return true;
        return (
          item.referenceCode.toLowerCase().includes(q) ||
          item.contactName.toLowerCase().includes(q) ||
          item.companyName.toLowerCase().includes(q) ||
          item.productName.toLowerCase().includes(q) ||
          item.origin.toLowerCase().includes(q) ||
          item.destination.toLowerCase().includes(q)
        );
      });
      const start = (page - 1) * limit;
      return { items: filtered.slice(start, start + limit), total: filtered.length };
    },
    async findById(id) {
      return items.find((i) => i.id === id) ?? null;
    },
    async updateById(id, patch) {
      const existing = items.find((i) => i.id === id);
      if (!existing) return null;
      const updated: ShipmentInquiryRecord = {
        ...existing,
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.internalRemarks !== undefined ? { internalRemarks: patch.internalRemarks } : {}),
        updatedAt: new Date(Date.UTC(2026, 11, 28, 14, 0, 0)),
      };
      items = items.map((i) => (i.id === id ? updated : i));
      return updated;
    },
  };
}

describe('Export & Logistics Shipment Inquiry API', () => {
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

  it('ShipmentInquiry model should validate fields and serialize id', async () => {
    const doc = new ShipmentInquiry({
      referenceCode: 'SHP-20261228-ABC123',
      contactName: 'Rohan Patel',
      companyName: 'Patel Exports',
      email: 'rohan@example.com',
      phone: '+91 98250 12345',
      country: 'India',
      productName: 'Groundnuts',
      quantity: 40,
      unit: 'MT',
      origin: 'Mundra Port, Gujarat',
      destination: 'Rotterdam, Netherlands',
      requiredServices: ['Export Documentation Coordination'],
      additionalRequirements: 'Buyer confirmed; flexible shipping window.',
    });

    await doc.validate();
    assert.equal(doc.status, 'new');
    const json = doc.toJSON() as unknown as Record<string, unknown>;
    assert.ok(json['id']);
    assert.equal(json['_id'], undefined);
  });

  it('should reject invalid input, honeypot spam, unauthenticated admin calls, and unauthorized role patches', async () => {
    const badRes = await fetch(`${baseUrl}/api/export-inquiries`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contactName: 'A',
        email: 'bad-email',
        quantity: -5,
      }),
    });
    assert.equal(badRes.status, 400);

    const botRes = await fetch(`${baseUrl}/api/export-inquiries`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contactName: 'Bot User',
        companyName: 'Bot Co',
        email: 'bot@example.com',
        phone: '+91 98250 12345',
        country: 'India',
        productName: 'Groundnuts',
        quantity: 20,
        unit: 'MT',
        origin: 'Mundra',
        destination: 'Dubai',
        website: 'http://spam.example',
      }),
    });
    assert.equal(botRes.status, 400);

    assert.equal((await fetch(`${baseUrl}/api/admin/export-inquiries`)).status, 401);

    const editorToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439099', email: 'editor@examine.example', role: 'editor' },
      { secret: TEST_JWT_SECRET },
    );
    const forbidden = await fetch(
      `${baseUrl}/api/admin/export-inquiries/507f1f77bcf86cd799439401`,
      {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${editorToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ status: 'reviewing', internalRemarks: 'Test' }),
      },
    );
    assert.equal(forbidden.status, 403);
  });

  it('service should generate unique references, hide internalRemarks publicly, and support filtering/updates', async () => {
    const repo = createInMemoryShipmentRepo();

    const receipt1 = await createShipmentInquiry(
      {
        contactName: 'Rohan Patel',
        companyName: 'Patel Exports',
        email: 'ROHAN@example.com',
        phone: '+91 98250 12345',
        country: 'India',
        productName: 'Groundnuts',
        quantity: 40,
        unit: 'MT',
        origin: 'Mundra Port',
        destination: 'Rotterdam',
        expectedShipmentDate: '2027-01-20',
        requiredServices: ['Documentation Support', 'Freight Coordination'],
      },
      repo,
    );
    assert.match(receipt1.referenceCode, /^SHP-\d{8}-[0-9A-F]{6}$/);
    assert.equal((receipt1 as Record<string, unknown>)['internalRemarks'], undefined);

    const receipt2 = await createShipmentInquiry(
      {
        contactName: 'Meera Shah',
        companyName: 'Shah Commodities',
        email: 'meera@example.com',
        phone: '+91 98250 67890',
        country: 'India',
        productName: 'Sesame Seeds',
        quantity: 2,
        unit: 'Containers',
        origin: 'Nhava Sheva',
        destination: 'Hamburg',
      },
      repo,
    );
    assert.notEqual(receipt1.referenceCode, receipt2.referenceCode);

    const list = await listShipmentInquiries({ search: 'Rotterdam', page: 1, limit: 10 }, repo);
    assert.equal(list.items.length, 1);
    const id = list.items[0]!.id;

    const updated = await updateShipmentInquiry(
      id,
      { status: 'quoted', internalRemarks: 'Shared indicative coordination steps.' },
      repo,
    );
    assert.equal(updated.status, 'quoted');
    assert.equal(updated.internalRemarks, 'Shared indicative coordination steps.');

    const detail = await getShipmentInquiryById(id, repo);
    assert.equal(detail.status, 'quoted');
    assert.equal(detail.email, 'rohan@example.com');
  });
});
