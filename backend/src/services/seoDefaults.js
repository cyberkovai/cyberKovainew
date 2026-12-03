export const slugifySeoKey = (val = '') =>
  String(val)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+|-+$/g, '');

export const createDefaultCta = (index = 1) => ({
  id: `cta_${index}`,
  label: `CTA Section #${index}`,
  enabled: index === 1,
  heading:
    index === 1
      ? 'Ready to Strengthen Your Cyber Defenses?'
      : index === 2
        ? 'Need Confidential Digital Forensics?'
        : 'Schedule a 24/7 Security Briefing',
  supporting_text:
    'Connect with Cyber Kovai specialists for enterprise-grade security audits, incident response, and evidence-led investigations.',
  button_label: 'Get Started',
  button_url: '/contact',
  image_url: '',
  image_meta: null,
  image_position: index % 2 === 0 ? 'left' : 'right',
  layout: index % 2 === 0 ? 'split-left' : 'split-right',
  text_align: 'left',
  bg_color: '#0e1030',
  text_color: '#f5f3ff',
});

export const DEFAULT_SECTION_ORDER = [
  'hero',
  'cta_1',
  'cta_2',
  'cta_3',
  'certifications',
  'testimonials',
  'faqs',
];

export const createEmptySeoContent = (pageName = 'New SEO Page', track = 'cyber') => ({
  track: track === 'forensics' ? 'forensics' : 'cyber',
  section_order: [...DEFAULT_SECTION_ORDER],
  hero: {
    badge: 'CYBER KOVAI',
    heading: pageName,
    subheading:
      'Enterprise cybersecurity, proactive threat defense, and confidential digital forensics tailored to your organization.',
    button_label: 'Request Consultation',
    button_url: '/contact',
    image_url: '',
    image_meta: null,
    layout: 'split-right',
    text_align: 'left',
  },
  ctas: [createDefaultCta(1), createDefaultCta(2), createDefaultCta(3)],
  certifications: {
    heading: 'Accreditations & Certifications',
    subtitle: 'Verified compliance and industry-recognized security standards.',
    columns: 3,
    text_align: 'center',
    items: [],
  },
  testimonials: {
    heading: 'What Our Clients Say',
    subtitle: 'Trusted by organizations across industries for precision and discretion.',
    layout: 'grid-3',
    items: [],
  },
  faqs: {
    heading: 'Frequently Asked Questions',
    subtitle: 'Clear answers about our methodology, timelines, and confidentiality.',
    layout: 'accordion',
    items: [],
  },
});

export const buildNewSeoPageRecord = ({ page_key, page_name, url_slug, track } = {}) => {
  const cleanName = (page_name || 'Untitled SEO Page').trim();
  const cleanSlug = slugifySeoKey(url_slug || page_key || cleanName) || `page-${Date.now()}`;
  const resolvedTrack = track === 'forensics' ? 'forensics' : 'cyber';
  const now = new Date().toISOString();

  const seo = {
    seo_title: `${cleanName} | Cyber Kovai`,
    meta_description: `Learn more about ${cleanName} from Cyber Kovai — enterprise cybersecurity, VAPT, and digital forensics.`,
    url_slug: cleanSlug,
    focus_keyword: cleanName.toLowerCase(),
    seo_keywords: [cleanName.toLowerCase(), 'cyber kovai', 'cyber security'],
    canonical_url: `https://cyberkovai.com/${cleanSlug}`,
    og_title: `${cleanName} | Cyber Kovai`,
    og_description: `Enterprise cybersecurity and digital forensics: ${cleanName}.`,
    og_image: 'assets/images/logo.png',
    og_image_meta: null,
  };

  const content = createEmptySeoContent(cleanName, resolvedTrack);

  return {
    page_key: cleanSlug,
    page_name: cleanName,
    route_path: `/${cleanSlug}`,
    draft_seo: JSON.parse(JSON.stringify(seo)),
    published_seo: JSON.parse(JSON.stringify(seo)),
    draft_blocks: content,
    published_blocks: JSON.parse(JSON.stringify(content)),
    status: 'draft',
    has_unpublished_changes: true,
    published_at: null,
    created_at: now,
    updated_at: now,
  };
};
