import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicController } from '../src/controllers/publicController.js';
import { adminController } from '../src/controllers/adminController.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEO_JSON_PATH = path.resolve(__dirname, '../../data/seo_pages.json');
const hadSeoFile = fs.existsSync(SEO_JSON_PATH);
const originalSeoContent = hadSeoFile ? fs.readFileSync(SEO_JSON_PATH, 'utf8') : null;

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
}

describe('SEO Page Creator (Hero, 3 CTAs, Certifications, Testimonials, FAQs) Test Suite', () => {
  after(() => {
    if (hadSeoFile && originalSeoContent !== null) {
      fs.writeFileSync(SEO_JSON_PATH, originalSeoContent, 'utf8');
    } else if (!hadSeoFile && fs.existsSync(SEO_JSON_PATH)) {
      fs.unlinkSync(SEO_JSON_PATH);
    }
  });

  it('admin can create, draft, preview, publish, and delete a custom SEO page', async () => {
    const reqBase = { user: { username: 'tester' }, ip: '127.0.0.1', headers: {} };

    // 1. Create SEO page
    const resCreate = createMockRes();
    await adminController.createSeoPage(
      { ...reqBase, body: { page_name: 'Ransomware Recovery', url_slug: 'ransomware-recovery' } },
      resCreate
    );
    assert.strictEqual(resCreate.statusCode, 201);
    assert.strictEqual(resCreate.body.data.page_key, 'ransomware-recovery');
    assert.strictEqual(resCreate.body.data.status, 'draft');
    assert.strictEqual(resCreate.body.data.draft_blocks.ctas.length, 3);

    // 2. Public endpoint must return 404 while page is unpublished draft
    const resPubDraft = createMockRes();
    await publicController.getSeoPage({ params: { pageKey: 'ransomware-recovery' } }, resPubDraft);
    assert.strictEqual(resPubDraft.statusCode, 404);

    // 3. Save draft with Hero, 3 CTAs, Certifications, Testimonials, and FAQs
    const resSave = createMockRes();
    await adminController.saveSeoPageDraft(
      {
        ...reqBase,
        params: { pageKey: 'ransomware-recovery' },
        body: {
          page_name: 'Ransomware Recovery',
          draft_seo: {
            seo_title: 'Ransomware Recovery | Cyber Kovai',
            meta_description: '24/7 ransomware incident response and digital forensics.',
            url_slug: 'ransomware-recovery',
          },
          draft_blocks: {
            hero: { heading: '24/7 Ransomware Recovery', image_url: 'data/uploads/hero.png' },
            ctas: [
              { id: 'cta_1', enabled: true, heading: 'CTA 1', image_url: 'data/uploads/c1.png' },
              { id: 'cta_2', enabled: true, heading: 'CTA 2', image_url: 'data/uploads/c2.png' },
              { id: 'cta_3', enabled: true, heading: 'CTA 3', image_url: 'data/uploads/c3.png' },
            ],
            certifications: { heading: 'Certifications', items: [{ name: 'ISO 27001', issuer: 'ISO', image_url: '' }] },
            testimonials: { heading: 'Testimonials', items: [{ name: 'CISO', role: 'FinTech', quote: 'Fast recovery.' }] },
            faqs: { heading: 'FAQs', items: [{ question: 'How fast?', answer: 'Under 30 mins.' }] },
          },
        },
      },
      resSave
    );
    assert.strictEqual(resSave.statusCode, 200);
    assert.strictEqual(resSave.body.data.draft_blocks.hero.heading, '24/7 Ransomware Recovery');
    assert.strictEqual(resSave.body.data.draft_blocks.ctas.length, 3);
    assert.strictEqual(resSave.body.data.draft_blocks.certifications.items.length, 1);
    assert.strictEqual(resSave.body.data.draft_blocks.testimonials.items.length, 1);
    assert.strictEqual(resSave.body.data.draft_blocks.faqs.items.length, 1);

    // 4. Publish and verify public endpoint serves it
    const resPublish = createMockRes();
    await adminController.publishSeoPage({ ...reqBase, params: { pageKey: 'ransomware-recovery' }, body: {} }, resPublish);
    assert.strictEqual(resPublish.statusCode, 200);
    assert.strictEqual(resPublish.body.data.status, 'published');

    const resPublic = createMockRes();
    await publicController.getSeoPage({ params: { pageKey: 'ransomware-recovery' } }, resPublic);
    assert.strictEqual(resPublic.statusCode, 200);
    assert.strictEqual(resPublic.body.data.content.hero.heading, '24/7 Ransomware Recovery');
    assert.strictEqual(resPublic.body.data.content.ctas.length, 3);

    // 5. Delete SEO page
    const resDel = createMockRes();
    await adminController.deleteSeoPage({ ...reqBase, params: { pageKey: 'ransomware-recovery' } }, resDel);
    assert.strictEqual(resDel.statusCode, 200);
  });

  it('adminController.uploadSeoMedia rejects unsupported MIME types like SVG/GIF', async () => {
    const res = createMockRes();
    await adminController.uploadSeoMedia(
      {
        file: {
          originalname: 'bad.svg',
          mimetype: 'image/svg+xml',
          size: 128,
          buffer: Buffer.from('<svg></svg>'),
        },
        body: { pageKey: 'about' },
        user: { username: 'tester' },
        ip: '127.0.0.1',
        headers: {},
      },
      res
    );
    assert.strictEqual(res.statusCode, 400);
    assert.strictEqual(res.body.success, false);
  });
});
