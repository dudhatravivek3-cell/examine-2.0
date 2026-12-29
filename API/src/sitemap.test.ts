import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildSitemapXml } from './controllers/sitemap.controller.js';

describe('SEO Sitemap XML Builder', () => {
  it('builds valid XML sitemap URLs and escapes special characters', () => {
    const xml = buildSitemapXml('https://examine.example/', [
      { loc: '/' },
      { loc: '/products/groundnuts', lastmod: '2026-12-29' },
      { loc: '/blog/a&b' },
    ]);

    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<loc>https://examine.example/</loc>'));
    assert.ok(
      xml.includes(
        '<url><loc>https://examine.example/products/groundnuts</loc><lastmod>2026-12-29</lastmod></url>',
      ),
    );
    assert.ok(xml.includes('<loc>https://examine.example/blog/a&amp;b</loc>'));
    assert.ok(!xml.includes('/admin'));
  });
});
