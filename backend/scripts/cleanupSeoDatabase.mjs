import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

const { storageService } = await import('../src/services/storageService.js');

const siteUrl = (process.env.SITE_URL || process.env.FRONTEND_URL || 'https://cyberkovai.com')
  .split(/[\s,]+/)[0]
  .replace(/\/+$/, '') || 'https://cyberkovai.com';

const sanitizeSlug = (val = '') =>
  String(val)
    .replace(/^https?:\/\/[^/]+/i, '')
    .toLowerCase()
    .trim()
    .replace(/[?#].*$/, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9/-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/\/+/g, '/')
    .replace(/^[-/]+|[-/]+$/g, '');

async function runCleanup() {
  const rawRecords = await storageService._loadAllSeoRecords();
  const seenRoutes = new Set();
  const fixes = [];

  // 1. Audit and clean dynamic SEO landing pages
  for (const [key, rec] of Object.entries(rawRecords)) {
    if (key.startsWith('builtin:') || key.startsWith('service:')) continue;
    let changed = false;
    const draftSeo = { ...(rec.draft_seo || {}) };
    const pubSeo = { ...(rec.published_seo || {}) };

    const slug = sanitizeSlug(pubSeo.url_slug || draftSeo.url_slug || key) || key;
    const expectedRoute = `/${slug}`;
    let nextRoute = rec.route_path;

    if (!nextRoute || nextRoute !== expectedRoute) {
      fixes.push(`Fixed route_path for SEO page "${key}": "${nextRoute}" -> "${expectedRoute}"`);
      nextRoute = expectedRoute;
      changed = true;
    }

    if (seenRoutes.has(nextRoute)) {
      const deduped = `/${sanitizeSlug(key) || key}`;
      fixes.push(`Resolved duplicate route_path for "${key}": "${nextRoute}" -> "${deduped}"`);
      nextRoute = deduped;
      changed = true;
    }
    seenRoutes.add(nextRoute);

    for (const seoObj of [draftSeo, pubSeo]) {
      if (Object.keys(seoObj).length === 0) continue;
      if (!seoObj.url_slug || seoObj.url_slug !== slug) {
        seoObj.url_slug = slug;
        changed = true;
      }
      if (!seoObj.canonical_url || !/^https?:\/\//i.test(seoObj.canonical_url)) {
        seoObj.canonical_url = `${siteUrl}${nextRoute}`;
        fixes.push(`Added missing canonical_url for "${key}": ${seoObj.canonical_url}`);
        changed = true;
      }
    }

    if (changed) {
      await storageService._persistSeoRecord(key, {
        ...rec,
        route_path: nextRoute,
        draft_seo: draftSeo,
        published_seo: pubSeo,
        updated_at: new Date().toISOString(),
      });
    }
  }

  // 2. Audit and clean built-in & service SEO records via storageService.getBuiltinPagesSeo()
  const builtinPages = await storageService.getBuiltinPagesSeo();
  for (const page of builtinPages) {
    const storageKey = page.page_key.startsWith('service:') ? page.page_key : `builtin:${page.page_key}`;
    const existing = rawRecords[storageKey];
    if (!existing) continue;

    const existingRoute = existing.route_path;
    const existingSlug = existing.published_seo?.url_slug;
    const existingCanonical = existing.published_seo?.canonical_url;

    if (
      existingRoute !== page.route_path ||
      existingSlug !== page.url_slug ||
      !existingCanonical ||
      !/^https?:\/\//i.test(existingCanonical)
    ) {
      fixes.push(
        `Repaired ${storageKey}: route "${existingRoute}" -> "${page.route_path}", canonical -> "${page.canonical_url}"`,
      );
      await storageService.saveBuiltinPageSeo(page.page_key, {
        url_slug: page.url_slug,
        seo_title: page.seo_title,
        meta_description: page.meta_description,
        canonical_url: page.canonical_url,
      });
    }
  }

  if (fixes.length === 0) {
    console.log('SEO database audit complete: no corrupted or conflicting records found.');
  } else {
    console.log(`SEO database audit complete (${fixes.length} fixes applied):`);
    fixes.forEach((f) => console.log(` - ${f}`));
  }
}

runCleanup().catch((err) => {
  console.error('SEO cleanup failed:', err);
  process.exit(1);
});
