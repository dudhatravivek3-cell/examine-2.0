import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ContentItem } from './models/content.model.js';
import { sanitizeContentHtml } from './utils/html-sanitizer.js';
import { createContentValidation } from './validators/content.validator.js';

describe('Content & Knowledge Management API', () => {
  it('sanitizes dangerous HTML, scripts, event handlers, and unsafe URLs', () => {
    const dirty =
      '<script>alert(1)</script><h2 onclick="evil()">Heading</h2>' +
      '<p style="color:red">Hello <a href="javascript:alert(2)">bad</a> ' +
      '<a href="https://example.com">good</a></p>' +
      '<iframe src="https://evil.example"></iframe>' +
      '<img src="https://example.com/pic.png" onerror="alert(3)" alt="Safe" />';

    const clean = sanitizeContentHtml(dirty);
    assert.ok(!clean.includes('<script'));
    assert.ok(!clean.includes('<iframe'));
    assert.ok(!clean.includes('onclick'));
    assert.ok(!clean.includes('onerror'));
    assert.ok(!clean.includes('style='));
    assert.ok(!clean.includes('javascript:'));
    assert.ok(clean.includes('<h2>Heading</h2>'));
    assert.ok(clean.includes('href="https://example.com"'));
    assert.ok(clean.includes('rel="noopener noreferrer"'));
    assert.ok(clean.includes('src="https://example.com/pic.png"'));
  });

  it('validates ContentItem schema for blog, knowledge, commodity_guide, and faq', async () => {
    const doc = new ContentItem({
      title: 'Groundnut Export Readiness Guide',
      slug: 'groundnut-export-readiness-guide',
      contentType: 'commodity_guide',
      excerpt: 'Key details to review before exporting groundnuts.',
      body: '<p>Educational content.</p>',
      tags: ['groundnuts', 'export'],
      status: 'draft',
      displayOrder: 1,
      seoTitle: 'Groundnut Export Guide',
      seoDescription: 'Overview of groundnut export readiness.',
    });

    await doc.validate();
    assert.equal(doc.status, 'draft');
    assert.equal(doc.contentType, 'commodity_guide');
  });

  it('validates content body rules and rejects invalid types/ids', () => {
    const relatedValidator = createContentValidation.body?.['relatedProductIds']?.custom;
    assert.ok(relatedValidator);
    assert.match(relatedValidator(['not-an-id']) ?? '', /valid product ID/);
    assert.equal(relatedValidator(['507f1f77bcf86cd799439101']), null);

    const tagsValidator = createContentValidation.body?.['tags']?.custom;
    assert.ok(tagsValidator);
    assert.match(tagsValidator(['']) ?? '', /non-empty/);
    assert.equal(tagsValidator(['groundnuts', 'quality']), null);
  });
});
