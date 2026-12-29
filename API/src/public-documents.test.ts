import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Product } from './models/product.model.js';
import { createProduct, ProductRepository } from './services/product.service.js';
import { createProductValidation } from './validators/product.validator.js';

describe('Product Document Visibility & Validation', () => {
  it('defaults missing document visibility to private in Product schema', async () => {
    const doc = new Product({
      name: 'Schema Test Commodity',
      slug: 'schema-test-commodity',
      categoryId: '507f1f77bcf86cd799439011',
      shortDescription: 'Short description for testing.',
      detailedDescription: 'Detailed description for testing schema defaults.',
      documents: [
        {
          fileId: '11111111-1111-4111-8111-111111111111.pdf',
          category: 'documents',
          title: 'Legacy Doc',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          storedAt: '2026-12-01T00:00:00.000Z',
          displayOrder: 0,
        },
      ],
    });

    await doc.validate();
    assert.equal(doc.documents[0]?.visibility, 'private');
  });

  it('defaults missing visibility to private and preserves explicit public in product service', async () => {
    let savedDocs: unknown[] = [];
    const repo: ProductRepository = {
      async findCategoryById() {
        return { id: '507f1f77bcf86cd799439011', name: 'Test', isActive: true };
      },
      async list() {
        return { items: [], total: 0 };
      },
      async findById() {
        return null;
      },
      async findConflict() {
        return null;
      },
      async create(data) {
        savedDocs = data.documents;
        return {
          id: '507f1f77bcf86cd799439101',
          ...data,
          categoryName: 'Test',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
      async updateById() {
        return null;
      },
      async updateStatusById() {
        return null;
      },
    };

    await createProduct(
      {
        name: 'Visibility Service Test',
        categoryId: '507f1f77bcf86cd799439011',
        shortDescription: 'Short description for test.',
        detailedDescription: 'Detailed description for visibility service test.',
        documents: [
          {
            fileId: '11111111-1111-4111-8111-111111111111.pdf',
            category: 'documents',
            title: 'Private Default',
            mimeType: 'application/pdf',
            sizeBytes: 1000,
            storedAt: '2026-12-01T00:00:00.000Z',
          },
          {
            fileId: '22222222-2222-4222-8222-222222222222.pdf',
            category: 'documents',
            title: 'Public Brochure',
            mimeType: 'application/pdf',
            sizeBytes: 2000,
            storedAt: '2026-12-01T00:00:00.000Z',
            visibility: 'public',
          },
        ],
      },
      repo,
    );

    assert.equal(savedDocs.length, 2);
    assert.equal((savedDocs[0] as { visibility: string }).visibility, 'private');
    assert.equal((savedDocs[1] as { visibility: string }).visibility, 'public');
  });

  it('rejects invalid document visibility values in validator', () => {
    const custom = createProductValidation.body?.['documents']?.custom;
    assert.ok(custom, 'documents custom validator should exist');

    const err = custom([
      {
        fileId: '11111111-1111-4111-8111-111111111111.pdf',
        category: 'documents',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        storedAt: '2026-12-01T00:00:00.000Z',
        visibility: 'unlisted',
      },
    ]);
    assert.match(err ?? '', /visibility must be one of: public, private/);

    const ok = custom([
      {
        fileId: '11111111-1111-4111-8111-111111111111.pdf',
        category: 'documents',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        storedAt: '2026-12-01T00:00:00.000Z',
        visibility: 'public',
      },
    ]);
    assert.equal(ok, null);
  });
});
