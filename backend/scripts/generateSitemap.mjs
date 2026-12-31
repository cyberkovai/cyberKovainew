import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

const { storageService } = await import('../src/services/storageService.js');

const rawSiteUrl = process.env.SITE_URL || process.env.FRONTEND_URL || 'https://cyberkovai.com';
const siteUrl = rawSiteUrl.split(/[\s,]+/)[0].replace(/\/+$/, '') || 'https://cyberkovai.com';

const [builtinAndServicePages, seoPages] = await Promise.all([
  storageService.getBuiltinPagesSeo().catch(() => []),
  storageService.getSeoPages(false).catch(() => []),
]);

const escapeXml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const toIsoDate = (val) => {
  if (!val) return new Date().toISOString().split('T')[0];
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date().toISOString().split('T')[0] : d.toISOString().split('T')[0];
};

const urlMap = new Map();
const addUrl = (routePath, priority = '0.8', changefreq = 'weekly', lastmod = null) => {
  const cleanPath = routePath === '/' ? '/' : `/${String(routePath || '').replace(/^\/+/, '')}`;
  const loc = `${siteUrl}${cleanPath === '/' ? '/' : cleanPath}`;
  if (!urlMap.has(loc)) {
    urlMap.set(loc, { loc, priority, changefreq, lastmod: toIsoDate(lastmod) });
  }
};

const DEFAULT_SERVICE_SLUGS = [
  // Cyber Security Services
  'vulnerability-assessment-penetration-testing',
  'web-application-penetration-testing',
  'mobile-app-penetration-testing',
  'api-penetration-testing',
  'secure-source-code-review',
  'ecommerce-security',
  'saas-security',
  'devsecops',
  'ai-security',
  'network-penetration-testing',
  'wireless-penetration-testing',
  'firewall-security-audit',
  'cloud-configuration-review',
  'cloud-application-security-assessment-casa',
  'cloud-container-security',
  'gcp-server-hardening',
  'aws-server-hardening',
  'azure-server-hardening',
  'virtual-ciso-services',
  'black-box-testing',
  'email-security-audit',
  'server-hardening',
  'microsoft-365-security',
  'erp-security-audit-assessment',
  'security-architecture-review',
  'wordpress-security',
  // Investigation / Forensics Services
  'corporate-background-verification-bgv',
  'cybercrime-victim-assistance-account-recovery',
  'digital-investigations-osint',
  'social-media-investigations-impersonation-removal',
  'cyber-fraud-investigation-support',
  'digital-evidence-preservation-forensics',
  'executive-family-digital-protection',
  'cybersecurity-awareness-lea-training',
  'child-digital-safety-protection',
];

let hasServices = false;
for (const page of builtinAndServicePages) {
  if (page.page_type === 'cyber-service' || page.page_type === 'investigation-service') {
    hasServices = true;
  }
  const priority =
    page.page_key === 'portal'
      ? '1.0'
      : page.page_type === 'standard'
        ? '0.9'
        : '0.8';
  addUrl(page.route_path || page.default_route || '/', priority, 'weekly', page.updated_at);
}

if (!hasServices) {
  for (const slug of DEFAULT_SERVICE_SLUGS) {
    addUrl(`/services/${slug}`, '0.8', 'weekly', null);
  }
}

for (const seo of seoPages) {
  const slugPath = seo.route_path || (seo.seo?.url_slug ? `/${seo.seo.url_slug}` : `/${seo.page_key}`);
  addUrl(slugPath, '0.85', 'weekly', seo.published_at || seo.updated_at);
}

const itemsXml = Array.from(urlMap.values())
  .map(
    (u) =>
      `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
  )
  .join('\n');

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${itemsXml}\n</urlset>\n`;

const outPath = path.join(rootDir, 'frontend', 'public', 'sitemap.xml');
fs.writeFileSync(outPath, xml, 'utf8');
console.log(`Generated ${outPath} with ${urlMap.size} URLs.`);
