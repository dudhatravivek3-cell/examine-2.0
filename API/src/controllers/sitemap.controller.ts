import { Request, Response } from 'express';
import { envConfig } from '../config/env.config.js';
import { ContentItem } from '../models/content.model.js';
import { Product } from '../models/product.model.js';
import { asyncHandler } from '../utils/async-handler.js';

export interface SitemapUrlEntry {
  readonly loc: string;
  readonly lastmod?: string;
}

const STATIC_PUBLIC_PATHS = [
  '/',
  '/products',
  '/services',
  '/about',
  '/infrastructure',
  '/global-network',
  '/gallery',
  '/insights',
  '/blog',
  '/contact',
] as const;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(baseUrl: string, entries: readonly SitemapUrlEntry[]): string {
  const safeBase = baseUrl.replace(/\/+$/, '');
  const urls = entries
    .map((entry) => {
      const fullUrl = entry.loc.startsWith('http') ? entry.loc : `${safeBase}${entry.loc}`;
      const lastmodTag = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url><loc>${escapeXml(fullUrl)}</loc>${lastmodTag}</url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const getSitemapXml = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const [products, articles] = await Promise.all([
    Product.find({ status: 'published' }).select('slug updatedAt').lean().exec(),
    ContentItem.find({ status: 'published', contentType: { $ne: 'faq' } })
      .select('slug contentType updatedAt')
      .lean()
      .exec(),
  ]);

  const entries: SitemapUrlEntry[] = STATIC_PUBLIC_PATHS.map((path) => ({ loc: path }));

  for (const product of products) {
    entries.push({
      loc: `/products/${product.slug}`,
      lastmod: product.updatedAt ? new Date(product.updatedAt).toISOString().slice(0, 10) : undefined,
    });
  }

  for (const article of articles) {
    const prefix = article.contentType === 'blog' ? '/blog' : '/insights';
    entries.push({
      loc: `${prefix}/${article.slug}`,
      lastmod: article.updatedAt ? new Date(article.updatedAt).toISOString().slice(0, 10) : undefined,
    });
  }

  const xml = buildSitemapXml(envConfig.publicSiteUrl, entries);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.status(200).send(xml);
});
