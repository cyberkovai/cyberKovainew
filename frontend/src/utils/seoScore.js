/**
 * Computes an SEO health score (0-100) and actionable checks for a page's SEO config.
 */
export function evaluateSeoScore(seo = {}, blocks = []) {
  const title = (seo.seo_title || '').trim();
  const desc = (seo.meta_description || '').trim();
  const focus = (seo.focus_keyword || '').trim().toLowerCase();
  const keywords = Array.isArray(seo.seo_keywords) ? seo.seo_keywords : [];
  const canonical = (seo.canonical_url || '').trim();
  const ogTitle = (seo.og_title || '').trim();
  const ogDesc = (seo.og_description || '').trim();
  const ogImage = (seo.og_image || '').trim();

  const checks = [];
  let score = 0;

  // 1. SEO Title length (20 pts)
  if (title.length >= 30 && title.length <= 60) {
    score += 20;
    checks.push({ id: 'title_len', label: 'SEO Title length is optimal (30–60 chars)', passed: true });
  } else if (title.length > 0) {
    score += 10;
    checks.push({
      id: 'title_len',
      label: `SEO Title is ${title.length} chars (recommended 30–60)`,
      passed: false,
    });
  } else {
    checks.push({ id: 'title_len', label: 'SEO Title is missing', passed: false });
  }

  // 2. Meta Description length (20 pts)
  if (desc.length >= 110 && desc.length <= 160) {
    score += 20;
    checks.push({ id: 'desc_len', label: 'Meta Description length is optimal (110–160 chars)', passed: true });
  } else if (desc.length > 0) {
    score += 10;
    checks.push({
      id: 'desc_len',
      label: `Meta Description is ${desc.length} chars (recommended 110–160)`,
      passed: false,
    });
  } else {
    checks.push({ id: 'desc_len', label: 'Meta Description is missing', passed: false });
  }

  // 3. Focus Keyword usage (25 pts)
  if (focus) {
    score += 10;
    const inTitle = title.toLowerCase().includes(focus);
    const inDesc = desc.toLowerCase().includes(focus);
    const inHeadings = Array.isArray(blocks)
      && blocks.some((b) => (b.heading || '').toLowerCase().includes(focus));

    if (inTitle) score += 5;
    if (inDesc) score += 5;
    if (inHeadings) score += 5;

    checks.push({
      id: 'focus_kw',
      label:
        inTitle && inDesc
          ? `Focus keyword "${seo.focus_keyword}" appears in Title & Description`
          : `Include focus keyword "${seo.focus_keyword}" in Title, Description & Headings`,
      passed: inTitle && inDesc,
    });
  } else {
    checks.push({ id: 'focus_kw', label: 'Set a Focus Keyword to target', passed: false });
  }

  // 4. SEO Keywords chips (10 pts)
  if (keywords.length >= 3) {
    score += 10;
    checks.push({ id: 'kw_chips', label: `${keywords.length} SEO keywords configured`, passed: true });
  } else {
    if (keywords.length > 0) score += 5;
    checks.push({ id: 'kw_chips', label: 'Add at least 3 SEO keyword tags', passed: false });
  }

  // 5. Canonical URL (10 pts)
  if (/^https?:\/\//i.test(canonical)) {
    score += 10;
    checks.push({ id: 'canonical', label: 'Valid Canonical URL set', passed: true });
  } else {
    checks.push({ id: 'canonical', label: 'Add a full Canonical URL (https://...)', passed: false });
  }

  // 6. Open Graph Metadata (15 pts)
  if (ogTitle && ogDesc && ogImage) {
    score += 15;
    checks.push({ id: 'og', label: 'Open Graph title, description & social image configured', passed: true });
  } else {
    if (ogTitle || ogDesc || ogImage) score += 7;
    checks.push({ id: 'og', label: 'Complete Open Graph title, description & social image', passed: false });
  }

  return {
    score: Math.min(100, score),
    checks,
  };
}

export function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (!num) return '0 B';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}
