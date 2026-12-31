import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(frontendDir, '..');
const distDir = path.join(frontendDir, 'dist');
const publicDir = path.join(frontendDir, 'public');

const SITE_URL = (process.env.VITE_SITE_URL || process.env.SITE_URL || 'https://cyberkovai.com')
  .replace(/\/+$/, '');
const API_URL = (process.env.VITE_API_URL || 'https://cyber-kovainew-1tzo.vercel.app/api')
  .replace(/\/+$/, '');

const PRIVATE_PREFIXES = ['/admin', '/login', '/api', '/verify-2fa'];

const DEFAULT_STANDARD_PAGES = [
  {
    page_key: 'portal',
    route_path: '/',
    seo_title: 'Cyber Kovai | Cybersecurity & Digital Forensics',
    meta_description:
      'Cyber Kovai delivers offensive cybersecurity, VAPT, cloud security, and court-admissible digital forensics & cybercrime investigations.',
    h1: 'Cyber Kovai — Offensive Cybersecurity Assurance & Digital Forensics Investigations',
    h2s: ['Cybercrime Investigations & Digital Forensics', 'Offensive Security & Cyber Assurance'],
  },
  {
    page_key: 'cyber-security',
    route_path: '/cyber-security',
    seo_title: 'Cyber Security Services | Cyber Kovai',
    meta_description:
      'Enterprise penetration testing, VAPT, cloud security posture management, API security, and vCISO advisory by Cyber Kovai.',
    h1: 'Enterprise Cybersecurity & Penetration Testing Services',
    h2s: ['Application & Network Security', 'Cloud & Enterprise Security'],
  },
  {
    page_key: 'forensics',
    route_path: '/cyber-intelligence',
    seo_title: 'Digital Forensics & Cyber Investigations | Cyber Kovai',
    meta_description:
      'Confidential digital forensics, OSINT investigations, cyber fraud tracing, and digital evidence preservation by Cyber Kovai.',
    h1: 'Cybercrime Investigations & Digital Forensics',
    h2s: ['Digital Forensics & OSINT Intelligence', 'Cyber Fraud & Victim Support'],
  },
  {
    page_key: 'about',
    route_path: '/about',
    seo_title: 'About Us | Cyber Kovai',
    meta_description:
      'Learn about Cyber Kovai, our cybersecurity and digital investigation specialists, methodology, and enterprise assurance.',
    h1: 'About Cyber Kovai — Intelligence That Goes Beyond Data',
    h2s: ['Why Organizations Choose Cyber Kovai', 'Our Methodology & Standards'],
  },
  {
    page_key: 'team',
    route_path: '/team',
    seo_title: 'Our Team | Cyber Kovai',
    meta_description:
      'Meet the certified cybersecurity analysts, penetration testers, and digital forensic investigators at Cyber Kovai.',
    h1: 'Our Cybersecurity & Digital Forensics Team',
    h2s: ['Leadership & Specialists', 'Certifications & Experience'],
  },
  {
    page_key: 'contact',
    route_path: '/contact',
    seo_title: 'Contact Us | Cyber Kovai',
    meta_description:
      'Contact Cyber Kovai for 24/7 incident response, penetration testing, VAPT audits, and confidential digital investigations.',
    h1: 'Contact Cyber Kovai — 24/7 Security & Investigation Desk',
    h2s: ['Schedule an Audit or Consultation', 'Direct Contact Details'],
  },
  {
    page_key: 'cyber-investigation-hub',
    route_path: '/cyber-investigation-hub',
    seo_title: 'Cyber & Investigation Hub | Cyber Kovai',
    meta_description:
      'Browse specialized Cyber Kovai cybersecurity, threat intelligence, and digital forensic resource pages.',
    h1: 'Cyber & Investigation Hub',
    h2s: ['Specialized Security & Investigation Guides'],
  },
  {
    page_key: 'privacy-policy',
    route_path: '/privacy-policy',
    seo_title: 'Privacy Policy | Cyber Kovai',
    meta_description:
      'Read Cyber Kovai privacy policy detailing how client data, investigation confidentiality, and security records are protected.',
    h1: 'Privacy Policy',
    h2s: ['Data Protection & Confidentiality'],
  },
  {
    page_key: 'terms-conditions',
    route_path: '/terms-conditions',
    seo_title: 'Terms & Conditions | Cyber Kovai',
    meta_description:
      'Review Cyber Kovai terms and conditions governing cybersecurity assessments, digital forensics, and advisory engagements.',
    h1: 'Terms & Conditions',
    h2s: ['Service Terms & Engagement Scope'],
  },
  {
    page_key: 'security-disclosure',
    route_path: '/security-disclosure',
    seo_title: 'Security Disclosure | Cyber Kovai',
    meta_description:
      'Responsible vulnerability disclosure policy and security reporting guidelines for Cyber Kovai.',
    h1: 'Security & Vulnerability Disclosure Policy',
    h2s: ['Responsible Reporting Guidelines'],
  },
];

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isPrivateRoute(routePath) {
  const lower = String(routePath || '').toLowerCase();
  return PRIVATE_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`));
}

function normalizeRoute(routePath) {
  if (!routePath || routePath === '/') return '/';
  return `/${String(routePath).replace(/^\/+|\/+$/g, '')}`;
}

async function fetchJson(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function readLocalSeoPagesFallback() {
  try {
    const filePath = path.join(rootDir, 'data', 'seo_pages.json');
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Object.values(parsed || {})
      .filter((r) => r && r.status === 'published' && !String(r.page_key || '').startsWith('builtin:') && !String(r.page_key || '').startsWith('service:'))
      .map((r) => ({
        page_key: r.page_key,
        page_name: r.page_name,
        route_path: r.route_path || `/${r.page_key}`,
        seo: r.published_seo || r.draft_seo || {},
        content: r.published_blocks || r.draft_blocks || {},
        published_at: r.published_at || r.updated_at || null,
      }));
  } catch {
    return [];
  }
}

function readSitemapFallbackRoutes() {
  try {
    const xmlPath = path.join(publicDir, 'sitemap.xml');
    if (!fs.existsSync(xmlPath)) return [];
    const xml = fs.readFileSync(xmlPath, 'utf8');
    const matches = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)];
    return matches.map((m) => {
      try {
        const p = normalizeRoute(new URL(m[1]).pathname);
        if (p.startsWith('/seo/')) return null;
        return p;
      } catch {
        return null;
      }
    }).filter(Boolean);
  } catch {
    return [];
  }
}

function humanizeSlug(slug = '') {
  return String(slug)
    .replace(/^services\//, '')
    .split(/[-/]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

async function collectPages() {
  const [liveBuiltin, liveSeo] = await Promise.all([
    fetchJson(`${API_URL}/page-seo`),
    fetchJson(`${API_URL}/seo`),
  ]);

  const pagesByRoute = new Map();

  const registerPage = (record) => {
    const route = normalizeRoute(record.route_path);
    if (isPrivateRoute(route)) return;
    const canonical =
      record.canonical_url && /^https?:\/\//i.test(record.canonical_url)
        ? record.canonical_url
        : `${SITE_URL}${route === '/' ? '/' : route}`;
    if (!pagesByRoute.has(route)) {
      pagesByRoute.set(route, { ...record, route_path: route, canonical_url: canonical });
    }
  };

  if (Array.isArray(liveBuiltin) && liveBuiltin.length > 0) {
    for (const item of liveBuiltin) {
      const defMatch = DEFAULT_STANDARD_PAGES.find((d) => d.page_key === item.page_key);
      registerPage({
        page_key: item.page_key,
        page_type: item.page_type || 'standard',
        route_path: item.route_path || item.default_route || '/',
        seo_title: item.seo_title || `${item.page_name || 'Cyber Kovai'} | Cyber Kovai`,
        meta_description:
          item.meta_description ||
          defMatch?.meta_description ||
          `Explore ${item.page_name || humanizeSlug(item.route_path)} services and expertise at Cyber Kovai.`,
        canonical_url: item.canonical_url,
        h1: item.page_name || defMatch?.h1 || humanizeSlug(item.route_path),
        h2s: defMatch?.h2s || ['Overview & Capabilities', 'Consult Cyber Kovai'],
        priority: item.page_key === 'portal' ? '1.0' : item.page_type === 'standard' ? '0.9' : '0.8',
        lastmod: item.updated_at || null,
      });
    }
  } else {
    for (const def of DEFAULT_STANDARD_PAGES) {
      registerPage({ ...def, priority: def.page_key === 'portal' ? '1.0' : '0.9' });
    }
  }

  const seoList = Array.isArray(liveSeo) && liveSeo.length > 0 ? liveSeo : readLocalSeoPagesFallback();
  for (const seo of seoList) {
    const slug = seo.seo?.url_slug || seo.page_key;
    const route = normalizeRoute(seo.route_path || `/${slug}`);
    const hero = seo.content?.hero || {};
    const ctas = Array.isArray(seo.content?.ctas) ? seo.content.ctas.filter((c) => c && c.enabled !== false) : [];
    const faqs = seo.content?.faqs?.items || [];
    registerPage({
      page_key: seo.page_key,
      page_type: 'seo',
      route_path: route,
      seo_title: seo.seo?.seo_title || `${seo.page_name || humanizeSlug(route)} | Cyber Kovai`,
      meta_description:
        seo.seo?.meta_description ||
        hero.subheading ||
        `Specialized ${seo.page_name || humanizeSlug(route)} services by Cyber Kovai.`,
      canonical_url: seo.seo?.canonical_url,
      og_image: seo.seo?.og_image || hero.image_url || 'assets/images/logo.png',
      h1: hero.heading || seo.page_name || humanizeSlug(route),
      h2s: ctas.map((c) => c.heading).filter(Boolean),
      paragraphs: [hero.subheading, ...ctas.map((c) => c.supporting_text)].filter(Boolean),
      faqs,
      priority: '0.85',
      lastmod: seo.published_at || seo.updated_at || null,
    });
  }

  // Ensure any routes from existing sitemap.xml (such as services) are also covered
  for (const route of readSitemapFallbackRoutes()) {
    if (!pagesByRoute.has(route) && !isPrivateRoute(route)) {
      const label = humanizeSlug(route);
      registerPage({
        page_key: route.replace(/^\//, ''),
        page_type: route.startsWith('/services/') ? 'service' : 'standard',
        route_path: route,
        seo_title: `${label} | Cyber Kovai`,
        meta_description: `Learn about ${label} by Cyber Kovai — enterprise cybersecurity, VAPT, and digital forensic services.`,
        h1: label,
        h2s: ['Service Overview', 'Key Deliverables & Compliance'],
        priority: route.startsWith('/services/') ? '0.8' : '0.85',
      });
    }
  }

  return Array.from(pagesByRoute.values());
}

function buildPrerenderedHtml(templateHtml, page, navLinks) {
  const title = escapeHtml(page.seo_title);
  const desc = escapeHtml(page.meta_description);
  const canonical = escapeHtml(page.canonical_url);
  const ogImage = escapeHtml(
    page.og_image && /^https?:\/\//i.test(page.og_image)
      ? page.og_image
      : `${SITE_URL}/${String(page.og_image || 'assets/images/logo.png').replace(/^\/+/, '')}`,
  );

  let html = templateHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);

  const metaTags = [
    `<meta name="description" content="${desc}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Cyber Kovai" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${ogImage}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`,
  ].join('\n    ');

  html = html.replace('</head>', `    ${metaTags}\n  </head>`);

  const navHtml = navLinks
    .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
    .join(' | ');

  const h2Html = (page.h2s || [])
    .slice(0, 5)
    .map((h) => `<h2>${escapeHtml(h)}</h2>`)
    .join('\n          ');

  const paraHtml = (page.paragraphs || [page.meta_description])
    .slice(0, 4)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n          ');

  const faqHtml = (page.faqs || [])
    .slice(0, 5)
    .map((f) => `<div><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`)
    .join('\n          ');

  const semanticRoot = `<div id="root">
      <div class="prerendered-seo-shell" style="background:#050511;color:#f7f5ff;min-height:100vh;padding:2rem;">
        <header><nav aria-label="Primary Navigation">${navHtml}</nav></header>
        <main>
          <h1>${escapeHtml(page.h1 || page.seo_title)}</h1>
          ${paraHtml}
          ${h2Html}
          ${faqHtml}
        </main>
        <footer>
          <a href="/privacy-policy">Privacy Policy</a> |
          <a href="/terms-conditions">Terms &amp; Conditions</a> |
          <a href="/security-disclosure">Security Disclosure</a> |
          <a href="/sitemap.xml">Sitemap</a>
        </footer>
      </div>
    </div>`;

  return html.replace('<div id="root"></div>', semanticRoot);
}

function writeSitemap(pages) {
  const today = new Date().toISOString().split('T')[0];
  const urlsXml = pages
    .map((p) => {
      const d = p.lastmod ? new Date(p.lastmod) : null;
      const lastmod = d && !Number.isNaN(d.getTime()) ? d.toISOString().split('T')[0] : today;
      return `  <url>\n    <loc>${escapeXml(p.canonical_url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${p.priority || '0.8'}</priority>\n  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), xml, 'utf8');
}

async function run() {
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Cannot prerender: ${indexPath} does not exist. Run vite build first.`);
  }

  const templateHtml = fs.readFileSync(indexPath, 'utf8');
  const pages = await collectPages();

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/cyber-security', label: 'Cyber Security' },
    { href: '/cyber-intelligence', label: 'Digital Forensics' },
    { href: '/about', label: 'About Us' },
    { href: '/team', label: 'Our Team' },
    { href: '/contact', label: 'Contact Us' },
    { href: '/cyber-investigation-hub', label: 'Cyber & Investigation Hub' },
  ];

  let count = 0;
  for (const page of pages) {
    const html = buildPrerenderedHtml(templateHtml, page, navLinks);
    if (page.route_path === '/') {
      fs.writeFileSync(indexPath, html, 'utf8');
    } else {
      const targetDir = path.join(distDir, page.route_path.replace(/^\/+/, ''));
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
    }
    count += 1;
  }

  writeSitemap(pages);
  console.log(`Prerendered ${count} public routes and updated sitemap.xml.`);
}

run().catch((err) => {
  console.error('Prerender error:', err);
  process.exit(1);
});
