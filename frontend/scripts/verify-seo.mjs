import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const distDir = path.join(frontendDir, 'dist');

const FORBIDDEN_SITEMAP_PATTERNS = [
  /\/admin(\/|$)/i,
  /\/login(\/|$)/i,
  /\/api(\/|$)/i,
  /\/verify-2fa/i,
  /\.php(\?|$)/i,
  /\?section=/i,
  /\/seo\//i,
];

function createDistServer() {
  return http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const safeRel = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');

    let targetFile = path.join(distDir, safeRel);
    if (fs.existsSync(targetFile) && fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(targetFile, 'index.html');
    } else if (!fs.existsSync(targetFile)) {
      const cleanIndex = path.join(distDir, safeRel, 'index.html');
      targetFile = fs.existsSync(cleanIndex) ? cleanIndex : path.join(distDir, 'index.html');
    }

    const ext = path.extname(targetFile).toLowerCase();
    const mime =
      ext === '.html'
        ? 'text/html; charset=utf-8'
        : ext === '.xml'
          ? 'application/xml; charset=utf-8'
          : ext === '.txt'
            ? 'text/plain; charset=utf-8'
            : ext === '.js'
              ? 'application/javascript; charset=utf-8'
              : ext === '.css'
                ? 'text/css; charset=utf-8'
                : 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(targetFile).pipe(res);
  });
}

async function runVerification() {
  if (!fs.existsSync(path.join(distDir, 'sitemap.xml'))) {
    throw new Error('frontend/dist/sitemap.xml is missing. Run npm run build first.');
  }

  const server = createDistServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    if (sitemapRes.status !== 200) {
      throw new Error(`GET /sitemap.xml returned HTTP ${sitemapRes.status}`);
    }
    const sitemapXml = await sitemapRes.text();
    const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (locs.length === 0) {
      throw new Error('sitemap.xml contains 0 URLs.');
    }

    const titles = new Map();
    const descriptions = new Map();
    const failures = [];

    for (const loc of locs) {
      const parsed = new URL(loc);
      const pathname = parsed.pathname || '/';

      // Check 7: No forbidden / obsolete URLs in sitemap
      for (const rx of FORBIDDEN_SITEMAP_PATTERNS) {
        if (rx.test(loc)) {
          failures.push(`Forbidden/obsolete URL in sitemap: ${loc}`);
        }
      }

      // Check 1: Every sitemap URL returns HTTP 200
      const pageRes = await fetch(`${baseUrl}${pathname}`);
      if (pageRes.status !== 200) {
        failures.push(`URL ${pathname} returned HTTP ${pageRes.status}`);
        continue;
      }
      const html = await pageRes.text();

      // Check 2: Unique title and meta description
      const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? titleMatch[1].trim() : '';
      if (!title) {
        failures.push(`Missing <title> on ${pathname}`);
      } else if (titles.has(title)) {
        failures.push(`Duplicate <title> "${title}" on ${pathname} and ${titles.get(title)}`);
      } else {
        titles.set(title, pathname);
      }

      const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
      const desc = descMatch ? descMatch[1].trim() : '';
      if (!desc) {
        failures.push(`Missing meta description on ${pathname}`);
      } else if (descriptions.has(desc)) {
        failures.push(`Duplicate meta description on ${pathname} and ${descriptions.get(desc)}`);
      } else {
        descriptions.set(desc, pathname);
      }

      // Check 3: Correct canonical URL
      const canonMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i);
      const canonical = canonMatch ? canonMatch[1].trim() : '';
      if (!canonical || canonical !== loc) {
        failures.push(`Canonical mismatch on ${pathname}: got "${canonical}", expected "${loc}"`);
      }

      // Check 6: Prerendered HTML contains meaningful content (not empty root)
      if (/<div\s+id="root">\s*<\/div>/i.test(html)) {
        failures.push(`Empty #root on ${pathname} (not prerendered)`);
      }

      // Check 4 & 5: Homepage has <a href> links and <h1>
      if (pathname === '/') {
        if (!/<h1[^>]*>[\s\S]*?<\/h1>/i.test(html)) {
          failures.push('Homepage (/) is missing an <h1> tag');
        }
        if (!/<a\s+[^>]*href="[^"]+"/i.test(html)) {
          failures.push('Homepage (/) has no crawlable <a href> links');
        }
      }
    }

    // Check 8: SPA fallback works for admin/app routes
    const adminRes = await fetch(`${baseUrl}/admin/login`);
    if (adminRes.status !== 200) {
      failures.push(`SPA fallback /admin/login returned HTTP ${adminRes.status}`);
    } else {
      const adminHtml = await adminRes.text();
      if (!adminHtml.includes('id="root"')) {
        failures.push('SPA fallback /admin/login missing #root');
      }
    }

    if (failures.length > 0) {
      console.error(`SEO Verification FAILED (${failures.length} issues):`);
      failures.forEach((f) => console.error(` - ${f}`));
      process.exitCode = 1;
    } else {
      console.log(`SEO Verification PASSED: ${locs.length} sitemap URLs checked.`);
      console.log(' - All sitemap URLs return HTTP 200');
      console.log(` - ${titles.size} unique titles and ${descriptions.size} unique meta descriptions`);
      console.log(' - All canonical URLs match sitemap <loc>');
      console.log(' - Homepage contains <h1> and crawlable <a href> links');
      console.log(' - All routes contain prerendered HTML content');
      console.log(' - Zero obsolete/private URLs in sitemap');
      console.log(' - SPA fallback (/admin/login) returns HTTP 200');
    }
  } finally {
    server.close();
  }
}

runVerification().catch((err) => {
  console.error('Verification script error:', err);
  process.exit(1);
});
