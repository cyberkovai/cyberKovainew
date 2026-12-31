import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { supabase, isSupabaseConfigured } from '../config/supabase.js';
import {
  buildNewSeoPageRecord,
  createEmptySeoContent,
  createDefaultCta,
  slugifySeoKey,
} from './seoDefaults.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../../data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const SECURITY_DIR = path.resolve(__dirname, '../../../storage/security');

let inMemoryTestAdmins = {};

// Ensure directories exist if filesystem is writable (safely ignored on serverless environments like Vercel)
try {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
} catch (e) { }
try {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch (e) { }
try {
  if (!fs.existsSync(SECURITY_DIR)) fs.mkdirSync(SECURITY_DIR, { recursive: true });
} catch (e) { }

function readJson(filename, fallback = []) {
  try {
    let fullPath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      const altPath = path.join(__dirname, '../data', filename);
      if (fs.existsSync(altPath)) fullPath = altPath;
      else return fallback;
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error(`Error reading ${filename}:`, err.message);
    return fallback;
  }
}

function writeJson(filename, data) {
  try {
    const fullPath = path.join(DATA_DIR, filename);
    fs.writeFileSync(fullPath, JSON.stringify(data, null, 4), 'utf8');
    return true;
  } catch (err) {
    console.error(`Error writing ${filename}:`, err.message);
    return false;
  }
}

// Dynamic in-memory cache for Supabase service catalog (60s TTL)
let serviceCatalogCache = { time: 0, data: null };

const DEFAULT_CYBER_CATEGORIES = {
  'application-security': {
    id: 'application-security',
    name: 'Application Security',
    column: 1,
    order: 1,
    badge: 'APPSEC & CODE ASSURANCE',
    icon: '🛡️',
    short_desc: 'Comprehensive vulnerability assessments, penetration tests, and secure architecture for modern web, mobile, and API platforms.',
    services: [],
  },
  'network-security': {
    id: 'network-security',
    name: 'Network Security',
    column: 2,
    order: 2,
    badge: 'INFRASTRUCTURE & PERIMETER',
    icon: '🌐',
    short_desc: 'Securing corporate network perimeters, wireless topologies, firewall configs, and routing appliances.',
    services: [],
  },
  'cloud-security': {
    id: 'cloud-security',
    name: 'Cloud Security',
    column: 3,
    order: 3,
    badge: 'CLOUD & CONTAINER SECURITY',
    icon: '☁️',
    short_desc: 'Multi-cloud architecture auditing, CASA compliance, Kubernetes container security, and server hardening across AWS, GCP, and Azure.',
    services: [],
  },
  'enterprise-security': {
    id: 'enterprise-security',
    name: 'Enterprise Security',
    column: 4,
    order: 4,
    badge: 'ORGANIZATIONAL RESILIENCE',
    icon: '🏢',
    short_desc: 'Virtual CISO advisory, black box simulations, Microsoft 365 hardening, ERP audits, and zero-trust security architecture.',
    services: [],
  },
};

let inMemoryCyberServices = {};
let inMemoryInvestigationServices = [];

function readSecurityJson(filename, fallback = {}) {
  try {
    const fullPath = path.join(SECURITY_DIR, filename);
    if (!fs.existsSync(fullPath)) return fallback;
    const content = fs.readFileSync(fullPath, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error(`Error reading security file ${filename}:`, err.message);
    return fallback;
  }
}

function writeSecurityJson(filename, data) {
  try {
    const fullPath = path.join(SECURITY_DIR, filename);
    fs.writeFileSync(fullPath, JSON.stringify(data, null, 4), 'utf8');
    return true;
  } catch (err) {
    console.error(`Error writing security file ${filename}:`, err.message);
    return false;
  }
}

const SUPABASE_STORAGE_URL = 'https://nlopwybyiwmsypkrsogc.supabase.co/storage/v1/object/public/uploads';

function normalizeStorageUrl(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (/^(https?:)?\/\//i.test(s) || s.startsWith('data:') || s.startsWith('blob:')) {
    return s;
  }
  const m = s.match(/^(?:data\/)?uploads\/(.+)$/i);
  if (m) {
    return `${SUPABASE_STORAGE_URL}/${m[1]}`;
  }
  return s;
}

export const storageService = {
  // ==========================================
  // SETTINGS
  // Table: settings (id, site_name, site_tagline, site_email, site_phone, site_phone_tel, site_phone_alt, site_location, site_address, working_hours, social_linkedin, social_twitter, show_team, show_testimonials, created_at, updated_at)
  // ==========================================
  async getSettings() {
    const defaultSettings = {
      site_name: 'Cyber Kovai',
      site_tagline: 'Verified Facts, Confident Decisions.',
      site_email: 'info@cyberkovai.com',
      site_phone: '+91 63820 19821',
      site_phone_tel: '+916382019821',
      site_phone_alt: '+91 98765 43210',
      site_location: 'Coimbatore, Tamil Nadu, India',
      site_address: 'Cyber Kovai Intelligence & Forensics Center, Coimbatore, Tamil Nadu, India',
      working_hours: '24/7 Incident Response & Emergency Forensics',
      social_linkedin: 'https://linkedin.com',
      social_twitter: 'https://twitter.com',
      show_team: true,
      show_testimonials: true,
      investigation_threats_title: 'Incidents & Threats We <span class="ci-grad-text">Investigate</span>',
      investigation_threats_subtitle: 'Specialized investigative capabilities across diverse cybercrime, financial fraud, and digital dispute categories.',
    };

    let dbSettings = null;
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('settings').select('*').limit(1).single();
        if (!error && data) {
          dbSettings = {
            ...data,
            show_team: data.show_team === 1 || data.show_team === true,
            show_testimonials: data.show_testimonials === 1 || data.show_testimonials === true,
          };
        } else if (error) {
          console.warn('[Supabase Warning] getSettings:', error.message);
        }
      } catch (e) {
        console.warn('Supabase settings fallback:', e.message);
      }
    }
    const loaded = readJson('settings.json', defaultSettings);
    return { ...defaultSettings, ...loaded, ...(dbSettings || {}) };
  },

  async updateSettings(updated) {
    const current = await this.getSettings();
    const merged = { ...current, ...updated, updated_at: new Date().toISOString() };

    if (isSupabaseConfigured) {
      try {
        const dbPayload = {
          updated_at: merged.updated_at,
        };
        const validStringKeys = [
          'site_name', 'site_tagline', 'site_email', 'site_phone',
          'site_phone_tel', 'site_phone_alt', 'site_location', 'site_address',
          'working_hours', 'social_linkedin', 'social_twitter'
        ];
        for (const k of validStringKeys) {
          if (merged[k] !== undefined) dbPayload[k] = String(merged[k]);
        }
        if (merged.show_team !== undefined) {
          dbPayload.show_team = (merged.show_team === true || merged.show_team === 1 || merged.show_team === '1') ? 1 : 0;
        }
        if (merged.show_testimonials !== undefined) {
          dbPayload.show_testimonials = (merged.show_testimonials === true || merged.show_testimonials === 1 || merged.show_testimonials === '1') ? 1 : 0;
        }

        const { error } = await supabase.from('settings').update(dbPayload).eq('id', 1);
        if (error) {
          console.error('[Supabase Error] updateSettings failed:', error.message);
        } else {
          console.log('✅ Settings saved to Supabase settings table.');
        }

        // Two-way sync: keep section_visibility table in sync if show_team or show_testimonials were modified
        if (merged.show_team !== undefined || merged.show_testimonials !== undefined) {
          const secPayload = {};
          if (merged.show_team !== undefined) secPayload.show_team = dbPayload.show_team;
          if (merged.show_testimonials !== undefined) secPayload.show_testimonials = dbPayload.show_testimonials;
          await supabase.from('section_visibility').update(secPayload).eq('id', 1);
        }
      } catch (e) {
        console.warn('Supabase updateSettings fallback:', e.message);
      }
    }

    if (merged.show_team !== undefined || merged.show_testimonials !== undefined) {
      const curSections = readJson('sections.json', {});
      if (merged.show_team !== undefined) curSections.show_team = merged.show_team === true || merged.show_team === 1 || merged.show_team === '1';
      if (merged.show_testimonials !== undefined) curSections.show_testimonials = merged.show_testimonials === true || merged.show_testimonials === 1 || merged.show_testimonials === '1';
      writeJson('sections.json', curSections);
    }

    writeJson('settings.json', merged);
    return merged;
  },

  // ==========================================
  // SECTION VISIBILITY
  // Table: section_visibility (id, 41 boolean integer columns, updated_at)
  // ==========================================
  async getSectionVisibility() {
    const defaultSections = {
      cyber_hero: true,
      cyber_about: true,
      cyber_capabilities: true,
      cyber_stats: true,
      cyber_practices: true,
      cyber_process: true,
      cyber_industries: true,
      cyber_clients: true,
      cyber_coverage: true,
      cyber_credentials: true,
      cyber_simulator: true,
      cyber_faq: true,
      cyber_contact: true,
      inv_hero: true,
      inv_showcase: true,
      inv_services: true,
      inv_process: true,
      inv_risks: true,
      inv_credentials: true,
      inv_coverage: true,
      inv_clients: true,
      show_testimonials: true,
      inv_faq: true,
      inv_contact: true,
      about_hero: true,
      about_who_we_are: true,
      about_principles: true,
      about_cta: true,
      show_team: true,
      svc_hero: true,
      svc_overview: true,
      svc_capabilities: true,
      svc_methodology: true,
      svc_deliverables: true,
      svc_faqs: true,
      svc_related: true,
      svc_booking: true,
      contact_hero: true,
      contact_form_section: true,
      global_service_areas: true,
      global_chat_widget: true,
    };

    let config = { ...defaultSections };

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('section_visibility').select('*').limit(1).single();
        if (!error && data) {
          for (const [key, val] of Object.entries(data)) {
            if (key !== 'id' && key !== 'updated_at') {
              config[key] = (val === 1 || val === true || val === '1');
            }
          }
          return config;
        } else if (error) {
          console.warn('[Supabase Warning] getSectionVisibility:', error.message);
        }
      } catch (e) {
        console.warn('Supabase section_visibility fallback:', e.message);
      }
    }

    const raw = readJson('sections.json', {});
    for (const [key, val] of Object.entries(raw)) {
      if (key !== 'id' && key !== 'updated_at') {
        config[key] = (val === 1 || val === true || val === '1');
      }
    }
    return config;
  },

  async updateSectionVisibility(newConfig) {
    const current = await this.getSectionVisibility();
    const merged = { ...current };

    const validCols = [
      'cyber_hero', 'cyber_about', 'cyber_capabilities', 'cyber_stats', 'cyber_practices',
      'cyber_process', 'cyber_industries', 'cyber_clients', 'cyber_coverage', 'cyber_credentials',
      'cyber_simulator', 'cyber_faq', 'cyber_contact', 'inv_hero', 'inv_showcase',
      'inv_services', 'inv_process', 'inv_risks', 'inv_credentials', 'inv_coverage',
      'inv_clients', 'show_testimonials', 'inv_faq', 'inv_contact', 'about_hero',
      'about_who_we_are', 'about_principles', 'about_cta', 'show_team', 'svc_hero',
      'svc_overview', 'svc_capabilities', 'svc_methodology', 'svc_deliverables', 'svc_faqs',
      'svc_related', 'svc_booking', 'contact_hero', 'contact_form_section', 'global_service_areas',
      'global_chat_widget'
    ];

    for (const col of validCols) {
      if (newConfig[col] !== undefined) {
        merged[col] = (newConfig[col] === 1 || newConfig[col] === true || newConfig[col] === '1');
      }
    }
    merged.updated_at = new Date().toISOString();

    if (isSupabaseConfigured) {
      try {
        const dbPayload = { updated_at: merged.updated_at };
        for (const col of validCols) {
          dbPayload[col] = merged[col] ? 1 : 0;
        }

        const { error } = await supabase.from('section_visibility').update(dbPayload).eq('id', 1);
        if (error) {
          console.error('[Supabase Error] updateSectionVisibility failed:', error.message);
        } else {
          console.log('✅ Section visibility saved to Supabase section_visibility table.');
        }

        // Two-way sync: keep settings table in sync if show_team or show_testimonials were modified
        if (newConfig.show_team !== undefined || newConfig.show_testimonials !== undefined) {
          const settingsPayload = {};
          if (newConfig.show_team !== undefined) {
            settingsPayload.show_team = merged.show_team ? 1 : 0;
          }
          if (newConfig.show_testimonials !== undefined) {
            settingsPayload.show_testimonials = merged.show_testimonials ? 1 : 0;
          }
          await supabase.from('settings').update(settingsPayload).eq('id', 1);
        }
      } catch (e) {
        console.warn('Supabase updateSectionVisibility fallback:', e.message);
      }
    }

    // Keep settings.json in sync as well
    if (newConfig.show_team !== undefined || newConfig.show_testimonials !== undefined) {
      const curSettings = readJson('settings.json', {});
      if (newConfig.show_team !== undefined) curSettings.show_team = merged.show_team;
      if (newConfig.show_testimonials !== undefined) curSettings.show_testimonials = merged.show_testimonials;
      writeJson('settings.json', curSettings);
    }

    writeJson('sections.json', merged);
    return merged;
  },

  // ==========================================
  // CYBER CATEGORIES
  // Tables: cyber_service_categories, cyber_service_category_map
  // ==========================================
  async getCyberCategories() {
    if (isSupabaseConfigured) {
      try {
        const { data: cats, error: catErr } = await supabase
          .from('cyber_service_categories')
          .select('*')
          .order('sort_order', { ascending: true });

        const { data: mapRows, error: mapErr } = await supabase
          .from('cyber_service_category_map')
          .select('*')
          .order('sort_order', { ascending: true });

        if (!catErr && cats && cats.length > 0) {
          const map = {};
          cats.forEach(c => {
            const serviceSlugs = (!mapErr && mapRows)
              ? mapRows.filter(m => m.category_slug === c.slug).map(m => m.service_slug)
              : [];
            map[c.slug] = {
              id: c.slug,
              name: c.name,
              column: c.col_number,
              order: c.sort_order,
              badge: c.badge || '',
              icon: c.icon || '🛡️',
              short_desc: c.short_desc || '',
              services: serviceSlugs,
            };
          });
          return map;
        }
      } catch (e) {
        console.warn('Supabase categories fallback:', e.message);
      }
    }
    return JSON.parse(JSON.stringify(DEFAULT_CYBER_CATEGORIES));
  },

  async updateCyberCategories(categories) {
    if (isSupabaseConfigured) {
      try {
        for (const [id, val] of Object.entries(categories)) {
          const catRow = {
            slug: id,
            name: val.name || id,
            col_number: Number(val.column || val.col_number) || 1,
            sort_order: Number(val.order || val.sort_order) || 1,
            badge: val.badge || '',
            icon: val.icon || '🛡️',
            short_desc: val.short_desc || '',
          };
          await supabase.from('cyber_service_categories').upsert([catRow], { onConflict: 'slug' });

          if (Array.isArray(val.services)) {
            await supabase.from('cyber_service_category_map').delete().eq('category_slug', id);
            if (val.services.length > 0) {
              const mapInserts = val.services.map((svcSlug, idx) => ({
                category_slug: id,
                service_slug: svcSlug,
                sort_order: idx + 1,
              }));
              await supabase.from('cyber_service_category_map').insert(mapInserts);
            }
          }
        }
        console.log('✅ Cyber categories saved to Supabase.');
      } catch (e) {
        console.warn('Supabase updateCyberCategories fallback:', e.message);
      }
    }
    return categories;
  },

  // ==========================================
  // CYBER SERVICES
  // Table: cyber_services (id, slug, category, title, nav_label, footer_name, badge, icon, image, tagline, short_desc, overview, why_needed, key_features, methodology, deliverables, compliance, faqs, sort_order, status, active, created_at, updated_at)
  // Constraint: UNIQUE (slug)
  // ==========================================
  async getCyberServices(includeInactive = true) {
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('cyber_services').select('*').order('sort_order', { ascending: true });
        if (!includeInactive) query = query.or('status.eq.active,active.eq.true');
        const { data, error } = await query;
        if (!error && Array.isArray(data) && data.length > 0) {
          const map = {};
          for (const s of data) {
            map[s.slug] = {
              ...s,
              id: s.slug,
              slug: s.slug,
              category: s.category || 'application-security',
              title: s.title || s.slug,
              nav_label: s.nav_label || '',
              footer_name: s.footer_name || '',
              badge: s.badge || '',
              icon: s.icon || '🛡️',
              image: s.image || '',
              tagline: s.tagline || '',
              short_desc: s.short_desc || '',
              overview: s.overview || '',
              why_needed: s.why_needed || '',
              key_features: Array.isArray(s.key_features) ? s.key_features : (typeof s.key_features === 'string' ? JSON.parse(s.key_features) : []),
              methodology: Array.isArray(s.methodology) ? s.methodology : (typeof s.methodology === 'string' ? JSON.parse(s.methodology) : []),
              deliverables: Array.isArray(s.deliverables) ? s.deliverables : (typeof s.deliverables === 'string' ? JSON.parse(s.deliverables) : []),
              compliance: Array.isArray(s.compliance) ? s.compliance : (typeof s.compliance === 'string' ? JSON.parse(s.compliance) : []),
              faqs: Array.isArray(s.faqs) ? s.faqs : (typeof s.faqs === 'string' ? JSON.parse(s.faqs) : []),
              status: s.status || (s.active !== false ? 'active' : 'inactive'),
              active: s.status === 'active' || s.active === true,
              sort_order: Number(s.sort_order) || 1,
              created_at: s.created_at,
              updated_at: s.updated_at,
            };
          }
          return map;
        }
      } catch (e) {
        console.warn('Supabase getCyberServices fallback:', e.message);
      }
    }

    if (Object.keys(inMemoryCyberServices).length === 0 && process.env.NODE_ENV === 'test') {
      return {
        'vulnerability-assessment-penetration-testing': {
          slug: 'vulnerability-assessment-penetration-testing',
          title: 'Vulnerability Assessment & Penetration Testing',
          active: true,
          status: 'active',
        },
      };
    }
    if (includeInactive) return inMemoryCyberServices;
    const filtered = {};
    for (const [slug, item] of Object.entries(inMemoryCyberServices)) {
      if (item.active !== false && item.status !== 'inactive') filtered[slug] = item;
    }
    return filtered;
  },

  async getCyberService(slug) {
    const all = await this.getCyberServices(true);
    return all[slug] || null;
  },

  async saveCyberService(serviceData, originalSlug = null) {
    serviceCatalogCache = { time: 0, data: null };
    const all = await this.getCyberServices(true);
    const slug = serviceData.slug || originalSlug;
    if (originalSlug && originalSlug !== slug) {
      delete all[originalSlug];
      if (isSupabaseConfigured) {
        try {
          await supabase.from('cyber_service_category_map').delete().eq('service_slug', originalSlug);
          await supabase.from('cyber_services').delete().eq('slug', originalSlug);
        } catch (e) { }
      }
    }
    const now = new Date().toISOString();
    const service = {
      ...serviceData,
      slug,
      updated_at: now,
      created_at: serviceData.created_at || now,
    };
    all[slug] = service;

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          slug,
          category: service.category || 'application-security',
          title: service.title || slug,
          nav_label: service.nav_label || '',
          footer_name: service.footer_name || '',
          badge: service.badge || '',
          icon: service.icon || '🛡️',
          image: service.image || '',
          tagline: service.tagline || '',
          short_desc: service.short_desc || '',
          overview: service.overview || '',
          why_needed: service.why_needed || '',
          key_features: service.key_features || [],
          methodology: service.methodology || [],
          deliverables: service.deliverables || [],
          compliance: service.compliance || [],
          faqs: service.faqs || [],
          status: service.status || (service.active !== false ? 'active' : 'inactive'),
          active: service.status === 'active' || service.active !== false,
          updated_at: now,
        };
        await supabase.from('cyber_services').upsert([dbRow], { onConflict: 'slug' });

        if (service.category) {
          const { data: existingMap } = await supabase
            .from('cyber_service_category_map')
            .select('id')
            .eq('service_slug', slug)
            .limit(1);

          if (existingMap && existingMap.length > 0) {
            await supabase
              .from('cyber_service_category_map')
              .update({ category_slug: service.category })
              .eq('service_slug', slug);
          } else {
            await supabase
              .from('cyber_service_category_map')
              .insert([{ category_slug: service.category, service_slug: slug, sort_order: 99 }]);
          }
        }
      } catch (e) {
        console.warn('Supabase saveCyberService category map fallback:', e.message);
      }
    }
    inMemoryCyberServices[slug] = service;
    return service;
  },

  async deleteCyberService(slug) {
    serviceCatalogCache = { time: 0, data: null };
    const all = await this.getCyberServices(true);
    if (!all[slug] && !inMemoryCyberServices[slug]) return false;
    delete all[slug];
    delete inMemoryCyberServices[slug];
    if (isSupabaseConfigured) {
      try {
        await supabase.from('cyber_service_category_map').delete().eq('service_slug', slug);
        await supabase.from('cyber_services').delete().eq('slug', slug);
      } catch (e) { }
    }
    return true;
  },

  // ==========================================
  // CYBER PRACTICES
  // Table: cyber_practices (id, practice_id, code, title, slug, link, tag, badge, status_text, icon, is_hero, description, sort_order, status, created_at, updated_at)
  // Constraint: UNIQUE (slug)
  // ==========================================
  async getCyberPracticesSettings() {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('cyber_practices_settings').select('*').limit(1).maybeSingle();
        if (!error && data) {
          return {
            tag: data.tag || 'OUR PRACTICES',
            title: data.title || 'Core Cyber Practices. One Standard: <span>Uncompromising Defense.</span>',
            subtitle: data.subtitle || 'Comprehensive offensive and defensive cybersecurity practices engineered for modern digital enterprises.',
          };
        }
      } catch (e) { }
    }
    const settingsData = readJson('cyber_practices_settings.json', null);
    if (settingsData && typeof settingsData === 'object' && Object.keys(settingsData).length > 0) {
      return {
        tag: settingsData.tag || settingsData.badge || 'OUR PRACTICES',
        title: settingsData.title || 'Core Cyber Practices. One Standard: <span>Uncompromising Defense.</span>',
        subtitle: settingsData.subtitle || settingsData.subtext || 'Comprehensive offensive and defensive cybersecurity practices engineered for modern digital enterprises.',
        ...settingsData
      };
    }
    const fileData = readJson('cyber_practices.json', null);
    if (fileData && !Array.isArray(fileData) && fileData.settings) {
      return {
        tag: fileData.settings.tag || fileData.settings.badge || 'OUR PRACTICES',
        title: fileData.settings.title || 'Core Cyber Practices. One Standard: <span>Uncompromising Defense.</span>',
        subtitle: fileData.settings.subtitle || fileData.settings.subtext || 'Comprehensive offensive and defensive cybersecurity practices engineered for modern digital enterprises.',
        ...fileData.settings
      };
    }
    return {
      tag: 'OUR PRACTICES',
      title: 'Core Cyber Practices. One Standard: <span>Uncompromising Defense.</span>',
      subtitle: 'Comprehensive offensive and defensive cybersecurity practices engineered for modern digital enterprises.',
    };
  },

  async saveCyberPracticesSettings(settings) {
    const current = await this.getCyberPracticesSettings();
    const updated = {
      tag: (settings.tag !== undefined ? settings.tag : current.tag) || 'OUR PRACTICES',
      title: (settings.title !== undefined ? settings.title : current.title) || 'Core Cyber Practices. One Standard: <span>Uncompromising Defense.</span>',
      subtitle: (settings.subtitle !== undefined ? settings.subtitle : current.subtitle) || 'Comprehensive offensive and defensive cybersecurity practices engineered for modern digital enterprises.',
      updated_at: new Date().toISOString()
    };
    if (isSupabaseConfigured) {
      try {
        await supabase.from('cyber_practices_settings').upsert([{ id: 1, ...updated }], { onConflict: 'id' });
      } catch (e) { }
    }
    writeJson('cyber_practices_settings.json', updated);
    return updated;
  },

  async getCyberPractices(includeInactive = true) {
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('cyber_practices').select('*').order('sort_order', { ascending: true });
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          return data.map((p, idx) => ({
            id: p.practice_id || String(p.id || idx + 1),
            code: p.code || String(idx + 1).padStart(2, '0'),
            title: p.title || '',
            slug: p.slug || '',
            link: p.link || '',
            tag: p.tag || '',
            badge: p.badge || '',
            status_text: p.status_text || 'ARMORED',
            icon: p.icon || '🛡️',
            is_hero: p.is_hero === 1,
            description: p.description || '',
            order: Number(p.sort_order) || idx + 1,
            status: p.status || 'active',
            active: p.status === 'active',
            created_at: p.created_at,
            updated_at: p.updated_at,
          }));
        }
      } catch (e) {
        console.warn('Supabase cyber_practices fallback:', e.message);
      }
    }

    const fileData = readJson('cyber_practices.json', []);
    let list = Array.isArray(fileData) ? fileData : (fileData && Array.isArray(fileData.practices) ? fileData.practices : []);

    const normalized = list.map((p, idx) => {
      const isActive = p.status ? p.status === 'active' : p.active !== false;
      return {
        ...p,
        id: String(p.id ?? (idx + 1)),
        order: p.order !== undefined && p.order !== null ? Number(p.order) : (idx + 1),
        title: p.title || '',
        code: p.code || String(idx + 1).padStart(2, '0'),
        slug: p.slug || '',
        link: p.link || (p.slug ? `services/${p.slug}.php` : ''),
        tag: p.tag || `// SEC-${String(idx + 1).padStart(2, '0')}`,
        badge: p.badge || '',
        status_text: p.status_text || 'ARMORED',
        icon: p.icon || '🛡️',
        is_hero: Boolean(p.is_hero),
        status: isActive ? 'active' : 'inactive',
        active: isActive,
        description: p.description || '',
      };
    });

    normalized.sort((a, b) => (a.order || 0) - (b.order || 0));
    return includeInactive ? normalized : normalized.filter(p => p.active);
  },

  async saveCyberPractice(practiceData, id = null) {
    const list = await this.getCyberPractices(true);
    const practiceId = String(id || practiceData.id || (list.reduce((max, item) => Math.max(max, parseInt(item.id, 10) || 0), 0) + 1));

    const isActive = practiceData.status !== undefined
      ? practiceData.status === 'active'
      : (practiceData.active !== undefined ? Boolean(practiceData.active) : true);

    const title = (practiceData.title || '').trim();
    const slug = (practiceData.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')).trim();
    const order = practiceData.order !== undefined && practiceData.order !== '' ? Number(practiceData.order) : (list.length + 1);

    const item = {
      id: practiceId,
      code: practiceData.code || String(practiceId).padStart(2, '0'),
      title: title,
      slug: slug,
      link: practiceData.link || (slug ? `services/${slug}.php` : ''),
      tag: practiceData.tag || `// ${slug.replace(/[^a-zA-Z]/g, '').substring(0, 6).toUpperCase()}-${String(practiceId).padStart(2, '0')}`,
      badge: practiceData.badge || '',
      status_text: practiceData.status_text || 'ARMORED',
      icon: practiceData.icon || '🛡️',
      is_hero: Boolean(practiceData.is_hero),
      order: order,
      status: isActive ? 'active' : 'inactive',
      active: isActive,
      description: (practiceData.description || '').trim(),
      updated_at: new Date().toISOString(),
    };

    const idx = list.findIndex(p => String(p.id) === String(practiceId) || p.slug === slug);
    if (idx >= 0) {
      list[idx] = item;
    } else {
      list.push(item);
    }
    list.sort((a, b) => (a.order || 0) - (b.order || 0));
    writeJson('cyber_practices.json', list);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          practice_id: String(practiceId),
          code: item.code,
          title: item.title,
          slug: item.slug,
          link: item.link,
          tag: item.tag,
          badge: item.badge,
          status_text: item.status_text,
          icon: item.icon,
          is_hero: item.is_hero ? 1 : 0,
          description: item.description,
          sort_order: item.order,
          status: item.status,
          updated_at: item.updated_at,
        };
        const { error } = await supabase.from('cyber_practices').upsert([dbRow], { onConflict: 'slug' });
        if (error) {
          console.error('[Supabase Error] saveCyberPractice:', error.message);
        } else {
          console.log(`✅ Cyber Practice [${slug}] saved to Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase saveCyberPractice fallback:', e.message);
      }
    }
    return item;
  },

  async deleteCyberPractice(id) {
    const list = await this.getCyberPractices(true);
    const item = list.find(p => String(p.id) === String(id) || p.slug === id);
    const updated = list.filter(p => String(p.id) !== String(id) && p.slug !== id);
    writeJson('cyber_practices.json', updated);

    if (isSupabaseConfigured && item) {
      try {
        await supabase.from('cyber_practices').delete().or(`practice_id.eq.${item.id},slug.eq.${item.slug}`);
      } catch (e) {
        console.warn('Supabase deleteCyberPractice fallback:', e.message);
      }
    }
    return true;
  },

  async toggleCyberPracticeStatus(id) {
    const list = await this.getCyberPractices(true);
    const item = list.find(p => String(p.id) === String(id) || p.slug === id);
    if (!item) return null;

    const newActive = !item.active;
    item.active = newActive;
    item.status = newActive ? 'active' : 'inactive';
    item.updated_at = new Date().toISOString();

    writeJson('cyber_practices.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('cyber_practices')
          .update({ status: item.status, updated_at: item.updated_at })
          .or(`practice_id.eq.${item.id},slug.eq.${item.slug}`);
      } catch (e) {
        console.warn('Supabase toggleCyberPracticeStatus fallback:', e.message);
      }
    }
    return item;
  },

  // ==========================================
  // INVESTIGATION SERVICES
  // Table: investigation_services (id, service_id, slug, title, short, footer_name, icon, image, description, overview, sort_order, status, created_at, updated_at)
  // Constraint: UNIQUE (slug)
  // ==========================================
  async getInvestigationServices(includeInactive = true) {
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('investigation_services').select('*').order('sort_order', { ascending: true });
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          return data.map(s => ({
            id: s.service_id || String(s.id),
            service_id: s.service_id || String(s.id),
            slug: s.slug,
            title: s.title,
            short: s.short || s.footer_name || s.title,
            footer_name: s.footer_name || s.short || s.title,
            badge: s.badge || 'SPECIALIZED INVESTIGATION',
            tagline: s.tagline || s.short || s.title,
            icon: s.icon || '🛡️',
            image: s.image || '',
            description: s.description || s.short_desc || '',
            short_desc: s.short_desc || s.short || s.description || '',
            overview: s.overview || s.description || '',
            why_needed: s.why_needed || '',
            key_features: Array.isArray(s.key_features) ? s.key_features : (typeof s.key_features === 'string' ? JSON.parse(s.key_features) : []),
            methodology: Array.isArray(s.methodology) ? s.methodology : (typeof s.methodology === 'string' ? JSON.parse(s.methodology) : []),
            deliverables: Array.isArray(s.deliverables) ? s.deliverables : (typeof s.deliverables === 'string' ? JSON.parse(s.deliverables) : []),
            compliance: Array.isArray(s.compliance) ? s.compliance : (typeof s.compliance === 'string' ? JSON.parse(s.compliance) : []),
            faqs: Array.isArray(s.faqs) ? s.faqs : (typeof s.faqs === 'string' ? JSON.parse(s.faqs) : []),
            order: Number(s.sort_order) || 1,
            sort_order: Number(s.sort_order) || 1,
            status: s.status || 'active',
            active: s.status === 'active' || s.active === true,
            created_at: s.created_at,
            updated_at: s.updated_at,
          }));
        }
      } catch (e) {
        console.warn('Supabase investigation_services fallback:', e.message);
      }
    }
    const list = inMemoryInvestigationServices;
    const sorted = [...list].sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
    return includeInactive ? sorted : sorted.filter(s => (s.status ? s.status === 'active' : s.active !== false));
  },

  async getInvestigationService(slug) {
    const all = await this.getInvestigationServices(true);
    return all.find(s => s.slug === slug || s.id === slug) || null;
  },

  // FULL SERVICE CATALOG - Dynamically queried from Supabase
  async getServiceCatalog(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && serviceCatalogCache.data && (now - serviceCatalogCache.time < 60000)) {
      return serviceCatalogCache.data;
    }

    const services = {};
    const categories = {
      'digital-investigations': {
        id: 'digital-investigations',
        slug: 'digital-investigations',
        name: 'Digital Investigation & Forensics',
        column: 5,
        order: 5,
        badge: 'CRIMINAL & DIGITAL FORENSICS',
        icon: '🕵️‍♂️',
        short_desc: 'Court-admissible forensic preservation, OSINT intelligence, financial fraud tracing, and executive protection.',
        services: [],
      },
    };

    // 1. Categories from Supabase
    const storedCats = await this.getCyberCategories();
    for (const [key, catData] of Object.entries(storedCats || {})) {
      if (!categories[key]) categories[key] = { ...catData, services: [] };
    }

    // 2. Cyber services from Supabase
    const storedCyber = await this.getCyberServices(true);
    for (const [slug, data] of Object.entries(storedCyber || {})) {
      if (data && data.status && data.status !== 'active') continue;
      const catKey = data.category || 'application-security';
      services[slug] = { ...data };
      if (categories[catKey]) {
        if (!categories[catKey].services) categories[catKey].services = [];
        if (!categories[catKey].services.includes(slug)) {
          categories[catKey].services.push(slug);
        }
      }
    }

    // 3. Investigation services from Supabase
    const storedInv = await this.getInvestigationServices(true);
    const invSlugs = [];
    for (const inv of storedInv) {
      if (inv.status === 'inactive' || inv.active === false) continue;
      const slug = inv.slug;
      if (!slug) continue;
      invSlugs.push(slug);
      services[slug] = {
        title: inv.title,
        nav_label: inv.short || inv.title,
        footer_name: inv.footer_name || inv.short || inv.title,
        category: 'digital-investigations',
        badge: inv.badge || 'SPECIALIZED INVESTIGATION',
        tagline: inv.tagline || inv.short || inv.title,
        short_desc: inv.short_desc || inv.description || '',
        overview: inv.overview || inv.description || '',
        why_needed: inv.why_needed || 'Professional investigative support is critical when confronting cyber threats or digital legal proceedings.',
        image: inv.image || 'assets/images/investigation_01_victim_recovery.jpg',
        key_features: Array.isArray(inv.key_features) ? inv.key_features : [],
        methodology: Array.isArray(inv.methodology) ? inv.methodology : [],
        deliverables: Array.isArray(inv.deliverables) ? inv.deliverables : [],
        compliance: Array.isArray(inv.compliance) ? inv.compliance : [],
        faqs: Array.isArray(inv.faqs) ? inv.faqs : [],
        status: inv.status || 'active',
        active: inv.active !== false,
      };
    }
    categories['digital-investigations'].services = invSlugs;

    const result = { services, categories };
    serviceCatalogCache = { time: now, data: result };
    return result;
  },

  async getFullService(slug) {
    const catalog = await this.getServiceCatalog();
    let currentSlug = slug;
    let service = catalog.services[currentSlug] || null;

    if (!service) {
      currentSlug = 'vulnerability-assessment-penetration-testing';
      service = catalog.services[currentSlug] || null;
    }
    if (!service) return null;

    const categorySlug = service.category || 'application-security';
    const category = catalog.categories[categorySlug] || (
      categorySlug === 'digital-investigations' ? {
        name: 'Digital Investigation & Forensics',
        badge: 'CRIMINAL & DIGITAL FORENSICS',
        icon: '🕵️‍♂️',
      } : {
        name: 'Cyber Security',
        badge: 'SPECIALIZED SECURITY',
        icon: '🛡️',
      }
    );

    const categoryServices = (catalog.categories[categorySlug] && catalog.categories[categorySlug].services) || [];
    const related = [];
    for (const relSlug of categoryServices) {
      if (relSlug === currentSlug) continue;
      const rel = catalog.services[relSlug];
      if (!rel) continue;
      related.push({
        slug: relSlug,
        title: rel.title,
        short_desc: rel.short_desc || '',
        category: rel.category || categorySlug,
      });
      if (related.length >= 4) break;
    }

    return { slug: currentSlug, service, category, categorySlug, related };
  },

  async saveInvestigationService(data, originalSlug = null) {
    serviceCatalogCache = { time: 0, data: null };
    const rawSlug = data.slug || originalSlug || data.title || data.id || '';
    const slug = String(rawSlug)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `inv-service-${Date.now()}`;
    const status = data.status || (data.active !== false ? 'active' : 'inactive');
    const active = status === 'active';
    const order = data.order !== undefined && data.order !== '' ? Number(data.order) : (inMemoryInvestigationServices.length + 1);
    const serviceId = String(data.service_id || data.id || order);
    const now = new Date().toISOString();

    const item = {
      ...data,
      id: serviceId,
      service_id: serviceId,
      slug,
      status,
      active,
      order,
      sort_order: order,
      updated_at: now,
    };

    const targetSlug = originalSlug || slug;
    const idx = inMemoryInvestigationServices.findIndex(s => s.slug === targetSlug || s.service_id === serviceId);
    if (idx >= 0) {
      inMemoryInvestigationServices[idx] = item;
    } else {
      inMemoryInvestigationServices.push(item);
    }

    if (isSupabaseConfigured) {
      try {
        let existingId = null;
        try {
          const { data: bySlug } = await supabase
            .from('investigation_services')
            .select('id')
            .eq('slug', targetSlug)
            .maybeSingle();
          if (bySlug && bySlug.id) {
            existingId = bySlug.id;
          } else {
            const { data: byServiceId } = await supabase
              .from('investigation_services')
              .select('id')
              .eq('service_id', serviceId)
              .maybeSingle();
            if (byServiceId && byServiceId.id) {
              existingId = byServiceId.id;
            }
          }
        } catch (findErr) {
          console.warn('[Supabase] find existing investigation service warning:', findErr.message);
        }

        // Base database fields corresponding strictly to the PostgreSQL schema
        const dbRow = {
          service_id: serviceId,
          slug: slug,
          title: item.title || '',
          short: item.short || item.footer_name || item.title || '',
          footer_name: item.footer_name || item.short || item.title || '',
          icon: item.icon || '🛡️',
          image: item.image || '',
          description: item.description || item.short_desc || '',
          overview: item.overview || '',
          sort_order: order,
          status: status,
          updated_at: now,
        };

        // Rich columns (if added to database)
        if (item.badge) dbRow.badge = item.badge;
        if (item.tagline) dbRow.tagline = item.tagline;
        if (item.why_needed) dbRow.why_needed = item.why_needed;
        if (item.key_features) dbRow.key_features = item.key_features;
        if (item.methodology) dbRow.methodology = item.methodology;
        if (item.deliverables) dbRow.deliverables = item.deliverables;
        if (item.compliance) dbRow.compliance = item.compliance;
        if (item.faqs) dbRow.faqs = item.faqs;
        if (item.active !== undefined) dbRow.active = Boolean(active);

        let res;
        if (existingId) {
          res = await supabase.from('investigation_services').update(dbRow).eq('id', existingId).select().maybeSingle();
        } else {
          res = await supabase.from('investigation_services').insert([dbRow]).select().maybeSingle();
        }

        // If insert/update failed (e.g. unknown rich column in schema cache), retry with core standard columns
        if (res && res.error) {
          console.warn('[Supabase Warning] Rich row save failed, retrying with core columns:', res.error.message);
          const coreDbRow = {
            service_id: serviceId,
            slug: slug,
            title: item.title || '',
            short: item.short || item.footer_name || item.title || '',
            footer_name: item.footer_name || item.short || item.title || '',
            icon: item.icon || '🛡️',
            image: item.image || '',
            description: item.description || item.short_desc || '',
            overview: item.overview || '',
            sort_order: order,
            status: status,
            updated_at: now,
          };
          if (existingId) {
            res = await supabase.from('investigation_services').update(coreDbRow).eq('id', existingId).select().maybeSingle();
          } else {
            res = await supabase.from('investigation_services').insert([coreDbRow]).select().maybeSingle();
          }
        }

        if (res && res.error) {
          console.error('[Supabase Error] saveInvestigationService:', res.error.message);
          throw new Error(`Failed to save investigation service to Supabase: ${res.error.message}`);
        } else {
          console.log(`✅ Investigation Service [${slug}] saved to Supabase.`);
        }
      } catch (e) {
        console.error('Supabase saveInvestigationService error:', e.message);
        throw e;
      }
    }
    return item;
  },

  async deleteInvestigationService(slug) {
    serviceCatalogCache = { time: 0, data: null };
    inMemoryInvestigationServices = inMemoryInvestigationServices.filter(s => s.slug !== slug && s.id !== slug && s.service_id !== slug);

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('investigation_services')
          .delete()
          .eq('slug', slug);
        if (error) {
          await supabase.from('investigation_services').delete().eq('service_id', slug);
        }
      } catch (e) {
        console.warn('Supabase deleteInvestigationService fallback:', e.message);
      }
    }
    return true;
  },

  async toggleInvestigationServiceStatus(slug) {
    serviceCatalogCache = { time: 0, data: null };
    const item = inMemoryInvestigationServices.find(s => s.slug === slug || s.id === slug);
    let nextActive = true;
    if (item) {
      const isCurrentlyActive = item.status ? item.status === 'active' : item.active !== false;
      nextActive = !isCurrentlyActive;
      item.active = nextActive;
      item.status = nextActive ? 'active' : 'inactive';
      item.updated_at = new Date().toISOString();
    }

    if (isSupabaseConfigured) {
      try {
        const { data: currentDb } = await supabase
          .from('investigation_services')
          .select('id, status, active')
          .eq('slug', slug)
          .maybeSingle();

        if (currentDb) {
          const isAct = currentDb.status === 'active' || currentDb.active === true;
          nextActive = !isAct;
        }

        const now = new Date().toISOString();
        let updateRes = await supabase
          .from('investigation_services')
          .update({ status: nextActive ? 'active' : 'inactive', active: nextActive, updated_at: now })
          .eq('slug', slug)
          .select()
          .maybeSingle();

        if (updateRes.error) {
          // Retry without active column in case active column doesn't exist
          updateRes = await supabase
            .from('investigation_services')
            .update({ status: nextActive ? 'active' : 'inactive', updated_at: now })
            .eq('slug', slug)
            .select()
            .maybeSingle();
        }

        if (!updateRes.error && updateRes.data) return updateRes.data;
      } catch (e) {
        console.warn('Supabase toggleInvestigationServiceStatus fallback:', e.message);
      }
    }
    return item;
  },

  // ==========================================
  // INVESTIGATION THREATS
  // Table: investigation_threats (id, threat_id, text, size, accent, sort_order, status, created_at, updated_at)
  // ==========================================
  async getInvestigationThreats(includeInactive = true) {
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('investigation_threats').select('*').order('sort_order', { ascending: true });
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          return data.map(t => ({
            id: t.threat_id || String(t.id),
            threat_id: t.threat_id || String(t.id),
            text: t.text,
            name: t.text,
            size: t.size,
            accent: t.accent,
            order: Number(t.sort_order) || 1,
            sort_order: Number(t.sort_order) || 1,
            status: t.status,
            active: t.status === 'active',
            created_at: t.created_at,
            updated_at: t.updated_at,
          }));
        }
      } catch (e) {
        console.warn('Supabase investigation_threats fallback:', e.message);
      }
    }
    const list = readJson('investigation_threats.json', []);
    const sorted = [...list].sort((a, b) => (parseInt(a.order, 10) || 0) - (parseInt(b.order, 10) || 0));
    return includeInactive ? sorted : sorted.filter(t => (t.status ? t.status === 'active' : t.active !== false));
  },

  async saveInvestigationThreat(data, id = null) {
    const list = readJson('investigation_threats.json', []);
    let threatId = id || data.id;
    if (!threatId) {
      let maxId = 0;
      for (const item of list) {
        const num = parseInt(item.id, 10);
        if (!isNaN(num)) maxId = Math.max(maxId, num);
      }
      threatId = String(maxId + 1);
    } else {
      threatId = String(threatId);
    }

    const validSizes = ['xl', 'lg', 'md', 'sm'];
    const validAccents = ['purple', 'cyan', 'emerald', 'amber', 'rose'];

    const size = validSizes.includes(data.size) ? data.size : 'md';
    const accent = validAccents.includes(data.accent) ? data.accent : 'purple';
    const text = (data.text || data.name || '').trim();
    const status = data.status === 'inactive' || data.active === false ? 'inactive' : 'active';
    const order = data.order !== undefined && data.order !== '' ? parseInt(data.order, 10) : list.length + 1;
    const now = new Date().toISOString();

    const item = {
      ...data,
      id: threatId,
      threat_id: threatId,
      text: text,
      name: text,
      size: size,
      accent: accent,
      order: isNaN(order) ? list.length + 1 : order,
      status: status,
      active: status === 'active',
      updated_at: now,
    };

    const idx = list.findIndex(t => String(t.id) === String(threatId));
    if (idx >= 0) {
      item.created_at = list[idx].created_at || now;
      list[idx] = { ...list[idx], ...item };
    } else {
      item.created_at = now;
      list.push(item);
    }
    writeJson('investigation_threats.json', list);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          threat_id: threatId,
          text: text,
          size: size,
          accent: accent,
          sort_order: isNaN(order) ? 1 : order,
          status: status,
          updated_at: now,
        };
        const { data: existing } = await supabase
          .from('investigation_threats')
          .select('id')
          .eq('threat_id', threatId)
          .limit(1);

        if (existing && existing.length > 0) {
          await supabase.from('investigation_threats').update(dbRow).eq('threat_id', threatId);
        } else {
          await supabase.from('investigation_threats').insert([dbRow]);
        }
        console.log(`✅ Investigation Threat [${text}] saved to Supabase.`);
      } catch (e) {
        console.warn('Supabase saveInvestigationThreat fallback:', e.message);
      }
    }
    return item;
  },

  async deleteInvestigationThreat(id) {
    let list = readJson('investigation_threats.json', []);
    list = list.filter(t => String(t.id) !== String(id));
    writeJson('investigation_threats.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('investigation_threats').delete().eq('threat_id', String(id));
      } catch (e) {
        console.warn('Supabase deleteInvestigationThreat fallback:', e.message);
      }
    }
    return true;
  },

  async toggleInvestigationThreatStatus(id) {
    const list = readJson('investigation_threats.json', []);
    const item = list.find(t => String(t.id) === String(id));
    if (!item) return null;
    const curStatus = item.status || (item.active !== false ? 'active' : 'inactive');
    const newStatus = curStatus === 'active' ? 'inactive' : 'active';
    item.status = newStatus;
    item.active = newStatus === 'active';
    item.updated_at = new Date().toISOString();
    writeJson('investigation_threats.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('investigation_threats')
          .update({ status: newStatus, updated_at: item.updated_at })
          .eq('threat_id', String(id));
      } catch (e) {
        console.warn('Supabase toggleInvestigationThreatStatus fallback:', e.message);
      }
    }
    return item;
  },

  // ==========================================
  // TESTIMONIALS
  // Table: testimonials (id, testi_id, quote, name, role, avatar, rating, tag, sort_order, status, created_at, updated_at)
  // Constraint: UNIQUE (testi_id)
  // Testimonials are managed and fetched exclusively from Supabase
  // ==========================================
  async getTestimonials(includeInactive = true) {
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('testimonials').select('*').order('sort_order', { ascending: true });
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;
        if (error) {
          console.error('[Supabase Error] getTestimonials:', error.message);
          return [];
        }
        if (Array.isArray(data)) {
          return data.map(t => ({
            id: t.testi_id || String(t.id),
            testi_id: t.testi_id || String(t.id),
            name: t.name,
            role: t.role || '',
            quote: t.quote || '',
            content: t.quote || '',
            avatar: normalizeStorageUrl(t.avatar || 'assets/images/avatar_karthik.jpg'),
            rating: Number(t.rating) || 5,
            tag: t.tag || 'Digital Forensics',
            order: Number(t.sort_order) || 1,
            sort_order: Number(t.sort_order) || 1,
            status: t.status || 'active',
            active: t.status === 'active',
            created_at: t.created_at,
            updated_at: t.updated_at,
          }));
        }
      } catch (e) {
        console.warn('[Supabase Exception] getTestimonials:', e.message);
        return [];
      }
    }
    return [];
  },

  async saveTestimonial(data, id = null) {
    const testId = id || data.id || data.testi_id || `testi-${Date.now()}`;
    const isActive = data.status !== undefined ? (data.status === 'active') : (data.active !== false);
    const now = new Date().toISOString();
    const item = {
      ...data,
      id: testId,
      testi_id: testId,
      name: data.name || '',
      role: data.role || data.company || '',
      quote: data.quote || data.content || '',
      content: data.quote || data.content || '',
      tag: data.tag || data.track || 'Digital Forensics',
      rating: data.rating !== undefined ? Number(data.rating) : 5,
      avatar: data.avatar || 'assets/images/avatar_karthik.jpg',
      order: data.order !== undefined ? Number(data.order) : 1,
      sort_order: data.order !== undefined ? Number(data.order) : 1,
      status: isActive ? 'active' : 'inactive',
      active: isActive,
      updated_at: now,
    };

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          testi_id: String(testId),
          quote: item.quote,
          name: item.name,
          role: item.role,
          avatar: item.avatar,
          rating: item.rating,
          tag: item.tag,
          sort_order: item.order,
          status: item.status,
          updated_at: now,
        };
        const { error } = await supabase.from('testimonials').upsert([dbRow], { onConflict: 'testi_id' });
        if (error) {
          console.error('[Supabase Error] saveTestimonial:', error.message);
          throw new Error(error.message);
        } else {
          console.log(`✅ Testimonial [${item.name}] saved to Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase saveTestimonial error:', e.message);
        throw e;
      }
    }
    return item;
  },

  async deleteTestimonial(id) {
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('testimonials').delete().eq('testi_id', String(id));
        if (error) {
          console.error('[Supabase Error] deleteTestimonial:', error.message);
          throw new Error(error.message);
        }
        console.log(`✅ Testimonial [${id}] deleted from Supabase.`);
      } catch (e) {
        console.warn('Supabase deleteTestimonial error:', e.message);
        throw e;
      }
    }
    return true;
  },

  async toggleTestimonialStatus(id) {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('testimonials')
          .select('*')
          .eq('testi_id', String(id))
          .single();

        if (error || !data) {
          console.error('[Supabase Error] toggleTestimonialStatus fetch:', error?.message);
          throw new Error(error?.message || 'Testimonial not found in Supabase');
        }

        const nextStatus = data.status === 'active' ? 'inactive' : 'active';
        const updatedAt = new Date().toISOString();
        const { error: updateError } = await supabase
          .from('testimonials')
          .update({ status: nextStatus, updated_at: updatedAt })
          .eq('testi_id', String(id));

        if (updateError) {
          console.error('[Supabase Error] toggleTestimonialStatus update:', updateError.message);
          throw new Error(updateError.message);
        }

        return {
          id: data.testi_id,
          testi_id: data.testi_id,
          name: data.name,
          role: data.role,
          quote: data.quote,
          content: data.quote,
          avatar: data.avatar,
          rating: Number(data.rating) || 5,
          tag: data.tag,
          order: Number(data.sort_order) || 1,
          sort_order: Number(data.sort_order) || 1,
          status: nextStatus,
          active: nextStatus === 'active',
          updated_at: updatedAt,
        };
      } catch (e) {
        console.warn('Supabase toggleTestimonialStatus error:', e.message);
        throw e;
      }
    }
    return null;
  },

  // ==========================================
  // CLIENTS
  // Table: clients (id, client_id, name, category, desc, img, alt, website, track, sort_order, status, created_at, updated_at)
  // Constraint: UNIQUE (client_id)
  // ==========================================
  async getClients(track = 'all', includeInactive = true) {
    const wanted = track === 'forensics' ? 'investigation' : track;
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('clients').select('*').order('sort_order', { ascending: true });
        if (wanted !== 'all') {
          if (wanted === 'investigation') {
            query = query.or('track.eq.investigation,track.eq.both');
          } else if (wanted === 'cyber') {
            query = query.or('track.eq.cyber,track.eq.both');
          }
        }
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          return data.map(c => ({
            id: c.client_id || String(c.id),
            client_id: c.client_id || String(c.id),
            name: c.name,
            category: c.category || '',
            desc: c.desc || '',
            description: c.desc || '',
            img: normalizeStorageUrl(c.img || ''),
            image: normalizeStorageUrl(c.img || ''),
            alt: c.alt || c.name || '',
            website: c.website || '',
            track: c.track || 'both',
            order: Number(c.sort_order) || 1,
            sort_order: Number(c.sort_order) || 1,
            status: c.status || 'active',
            active: c.status === 'active',
            created_at: c.created_at,
            updated_at: c.updated_at,
          }));
        }
      } catch (e) {
        console.warn('Supabase clients fallback:', e.message);
      }
    }
    let list = readJson('clients.json', []);
    if (!includeInactive) list = list.filter(c => (c.status ? c.status === 'active' : c.active !== false));
    if (wanted !== 'all') {
      list = list.filter(c => {
        const itemTrack = c.track || 'both';
        if (wanted === 'investigation') {
          return itemTrack === 'investigation' || itemTrack === 'forensics' || itemTrack === 'both' || itemTrack === 'all';
        }
        if (wanted === 'cyber') {
          return itemTrack === 'cyber' || itemTrack === 'both' || itemTrack === 'all';
        }
        return true;
      });
    }
    list = list.map(c => ({
      ...c,
      active: c.status ? c.status === 'active' : c.active !== false,
      status: c.status || (c.active !== false ? 'active' : 'inactive'),
      order: Number(c.order) || 1
    }));
    list.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    return list;
  },

  async saveClient(data, id = null) {
    const list = readJson('clients.json', []);
    const clientId = id || data.id || `client-${Date.now()}`;
    const isActive = data.status ? data.status === 'active' : data.active !== false;
    const now = new Date().toISOString();
    const item = {
      ...data,
      id: clientId,
      client_id: clientId,
      status: isActive ? 'active' : 'inactive',
      active: isActive,
      order: data.order !== undefined && data.order !== null ? Number(data.order) : 1,
      updated_at: now,
    };

    const idx = list.findIndex(c => String(c.id) === String(clientId));
    if (idx >= 0) {
      list[idx] = item;
    } else {
      list.push(item);
    }
    writeJson('clients.json', list);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          client_id: String(clientId),
          name: item.name || '',
          category: item.category || '',
          desc: item.desc || item.description || '',
          img: item.img || item.image || '',
          alt: item.alt || item.name || '',
          website: item.website || '',
          track: ['investigation', 'cyber', 'both'].includes(item.track) ? item.track : 'both',
          sort_order: item.order,
          status: item.status,
          updated_at: now,
        };
        const { error } = await supabase.from('clients').upsert([dbRow], { onConflict: 'client_id' });
        if (error) {
          console.error('[Supabase Error] saveClient:', error.message);
        } else {
          console.log(`✅ Client [${item.name}] saved to Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase saveClient fallback:', e.message);
      }
    }
    return item;
  },

  async deleteClient(id) {
    let list = readJson('clients.json', []);
    list = list.filter(c => String(c.id) !== String(id));
    writeJson('clients.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('clients').delete().eq('client_id', String(id));
      } catch (e) {
        console.warn('Supabase deleteClient fallback:', e.message);
      }
    }
    return true;
  },

  async toggleClientStatus(id) {
    const list = readJson('clients.json', []);
    const item = list.find(c => String(c.id) === String(id));
    if (!item) return null;
    const isCurrentlyActive = item.status ? item.status === 'active' : item.active !== false;
    item.active = !isCurrentlyActive;
    item.status = item.active ? 'active' : 'inactive';
    item.updated_at = new Date().toISOString();
    writeJson('clients.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('clients')
          .update({ status: item.status, updated_at: item.updated_at })
          .eq('client_id', String(id));
      } catch (e) {
        console.warn('Supabase toggleClientStatus fallback:', e.message);
      }
    }
    return item;
  },

  // ==========================================
  // ACCREDITATIONS
  // Table: accreditations (id, accred_id, name, short_name, img, alt, website, track, sort_order, status, created_at, updated_at)
  // Constraint: UNIQUE (accred_id)
  // ==========================================
  async getAccreditations(track = 'all', includeInactive = true) {
    const wanted = track === 'forensics' ? 'investigation' : track;
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('accreditations').select('*').order('sort_order', { ascending: true });
        if (wanted !== 'all') {
          if (wanted === 'investigation') {
            query = query.or('track.eq.investigation,track.eq.both');
          } else if (wanted === 'cyber') {
            query = query.or('track.eq.cyber,track.eq.both');
          }
        }
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          return data.map(a => ({
            id: a.accred_id || String(a.id),
            accred_id: a.accred_id || String(a.id),
            name: a.name,
            short_name: a.short_name || '',
            img: normalizeStorageUrl(a.img),
            alt: a.alt || a.name || '',
            website: a.website || '',
            track: a.track || 'both',
            order: Number(a.sort_order) || 1,
            sort_order: Number(a.sort_order) || 1,
            status: a.status || 'active',
            active: a.status === 'active',
            created_at: a.created_at,
            updated_at: a.updated_at,
          }));
        }
      } catch (e) {
        console.warn('Supabase accreditations fallback:', e.message);
      }
    }

    const matchesTrack = (item) => {
      if (!wanted || wanted === 'all') return true;
      const itemTrack = item.track || 'both';
      if (wanted === 'investigation') {
        return itemTrack === 'investigation' || itemTrack === 'forensics' || itemTrack === 'both' || itemTrack === 'all';
      }
      if (wanted === 'cyber') {
        return itemTrack === 'cyber' || itemTrack === 'both' || itemTrack === 'all';
      }
      return itemTrack === wanted || itemTrack === 'both' || itemTrack === 'all';
    };
    const isVisible = (item) => {
      if (item.status) return item.status === 'active';
      return item.active !== false;
    };

    let list = readJson('accreditations.json', []);
    list = list.filter(matchesTrack);
    if (!includeInactive) list = list.filter(isVisible);
    list.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    return list;
  },

  async saveAccreditation(data, id = null) {
    const list = readJson('accreditations.json', []);
    const accId = id || data.id || `accred-${Date.now()}`;
    const idx = list.findIndex(a => String(a.id) === String(accId));
    const existing = idx >= 0 ? list[idx] : {};

    const name = String(data.name ?? existing.name ?? data.title ?? '').trim();
    const shortName = String(data.short_name ?? existing.short_name ?? data.code ?? '').trim();
    const rawTrack = data.track ?? existing.track ?? 'both';
    const track = ['investigation', 'cyber', 'both'].includes(rawTrack)
      ? rawTrack
      : (rawTrack === 'forensics' ? 'investigation' : 'both');
    const status = (data.status === 'inactive' || data.active === false) ? 'inactive' : 'active';
    const order = Number(data.order ?? existing.order ?? (list.length + 1)) || 1;
    const img = String(data.img ?? existing.img ?? 'assets/images/aid.png').trim();
    const alt = String(data.alt ?? existing.alt ?? (shortName ? `${shortName} - ${name}` : name)).trim();
    const now = new Date().toISOString();

    const item = {
      ...existing,
      ...data,
      id: accId,
      accred_id: accId,
      name,
      short_name: shortName,
      img,
      alt,
      website: String(data.website ?? existing.website ?? '').trim(),
      track,
      order,
      status,
      active: status === 'active',
      updated_at: now,
    };
    if (idx < 0) item.created_at = now;

    if (idx >= 0) {
      list[idx] = item;
    } else {
      list.push(item);
    }
    writeJson('accreditations.json', list);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          accred_id: String(accId),
          name: item.name,
          short_name: item.short_name,
          img: item.img,
          alt: item.alt,
          website: item.website,
          track: item.track,
          sort_order: item.order,
          status: item.status,
          updated_at: now,
        };
        const { error } = await supabase.from('accreditations').upsert([dbRow], { onConflict: 'accred_id' });
        if (error) {
          console.error('[Supabase Error] saveAccreditation:', error.message);
        } else {
          console.log(`✅ Accreditation [${item.name}] saved to Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase saveAccreditation fallback:', e.message);
      }
    }
    return item;
  },

  async deleteAccreditation(id) {
    let list = readJson('accreditations.json', []);
    list = list.filter(a => String(a.id) !== String(id) && String(a.accred_id) !== String(id));
    writeJson('accreditations.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('accreditations').delete().eq('accred_id', String(id));
        if (typeof id === 'number' || !isNaN(Number(id))) {
          await supabase.from('accreditations').delete().eq('id', Number(id));
        }
      } catch (e) {
        console.warn('Supabase deleteAccreditation fallback:', e.message);
      }
    }
    return true;
  },

  async toggleAccreditationStatus(id) {
    const list = readJson('accreditations.json', []);
    const item = list.find(a => String(a.id) === String(id));
    if (!item) return null;
    const currentlyActive = item.status ? item.status === 'active' : item.active !== false;
    item.status = currentlyActive ? 'inactive' : 'active';
    item.active = item.status === 'active';
    item.updated_at = new Date().toISOString();
    writeJson('accreditations.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('accreditations')
          .update({ status: item.status, updated_at: item.updated_at })
          .eq('accred_id', String(id));
      } catch (e) {
        console.warn('Supabase toggleAccreditationStatus fallback:', e.message);
      }
    }
    return item;
  },

  // ==========================================
  // TEAM MEMBERS
  // Tables: team, team_specializations, team_domains
  // ==========================================
  async getTeamMembers(includeInactive = true) {
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('team').select('*').order('sort_order', { ascending: true });
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;

        const { data: specData } = await supabase.from('team_specializations').select('*').order('sort_order', { ascending: true });
        const { data: domData } = await supabase.from('team_domains').select('*').order('sort_order', { ascending: true });

        if (!error && data && data.length > 0) {
          return data.map(m => {
            const memberId = m.member_id || String(m.id);
            const specs = (specData || []).filter(s => s.team_id === memberId).map(s => s.name);
            const doms = (domData || []).filter(d => d.team_id === memberId).map(d => ({
              icon: d.icon || '🛡️',
              title: d.title,
              desc: d.desc,
            }));

            return {
              id: memberId,
              member_id: memberId,
              name: m.name,
              role: m.role || '',
              company: m.company || '',
              experience: m.experience || '',
              badge: m.badge || '',
              photo: normalizeStorageUrl(m.photo || ''),
              bio: m.bio || '',
              specializations: specs,
              domains: doms,
              order: Number(m.sort_order) || 1,
              sort_order: Number(m.sort_order) || 1,
              status: m.status || 'active',
              active: m.status === 'active',
              created_at: m.created_at,
              updated_at: m.updated_at,
            };
          });
        }
      } catch (e) {
        console.warn('Supabase team fallback:', e.message);
      }
    }
    const list = readJson('team.json', []);
    return includeInactive ? list : list.filter(m => (m.status ? m.status === 'active' : m.active !== false));
  },

  async saveTeamMember(data, id = null) {
    const list = readJson('team.json', []);
    const memberId = id || data.id || `member-${Date.now()}`;
    const now = new Date().toISOString();
    const isActive = data.status ? data.status === 'active' : data.active !== false;

    const item = {
      ...data,
      id: memberId,
      member_id: memberId,
      status: isActive ? 'active' : 'inactive',
      active: isActive,
      order: Number(data.order || data.sort_order) || 1,
      updated_at: now,
    };

    const idx = list.findIndex(m => String(m.id) === String(memberId));
    if (idx >= 0) {
      list[idx] = item;
    } else {
      list.push(item);
    }
    writeJson('team.json', list);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          member_id: String(memberId),
          name: item.name || '',
          role: item.role || '',
          company: item.company || '',
          experience: item.experience || '',
          badge: item.badge || '',
          photo: item.photo || item.image || '',
          bio: item.bio || '',
          sort_order: item.order,
          status: item.status,
          updated_at: now,
        };
        const { error } = await supabase.from('team').upsert([dbRow], { onConflict: 'member_id' });
        if (error) {
          console.error('[Supabase Error] saveTeamMember:', error.message);
        } else {
          console.log(`✅ Team member [${item.name}] saved to Supabase.`);
        }

        if (Array.isArray(item.specializations)) {
          await supabase.from('team_specializations').delete().eq('team_id', String(memberId));
          if (item.specializations.length > 0) {
            await supabase.from('team_specializations').insert(
              item.specializations.map((name, i) => ({ team_id: String(memberId), name, sort_order: i + 1 }))
            );
          }
        }
        if (Array.isArray(item.domains)) {
          await supabase.from('team_domains').delete().eq('team_id', String(memberId));
          if (item.domains.length > 0) {
            await supabase.from('team_domains').insert(
              item.domains.map((d, i) => ({
                team_id: String(memberId),
                icon: d.icon || '🛡️',
                title: d.title || '',
                desc: d.desc || '',
                sort_order: i + 1,
              }))
            );
          }
        }
      } catch (e) {
        console.warn('Supabase saveTeamMember fallback:', e.message);
      }
    }
    return item;
  },

  async deleteTeamMember(id) {
    let list = readJson('team.json', []);
    list = list.filter(m => String(m.id) !== String(id));
    writeJson('team.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('team_specializations').delete().eq('team_id', String(id));
        await supabase.from('team_domains').delete().eq('team_id', String(id));
        await supabase.from('team').delete().eq('member_id', String(id));
      } catch (e) {
        console.warn('Supabase deleteTeamMember fallback:', e.message);
      }
    }
    return true;
  },

  // ==========================================
  // FAQS
  // Table: faqs (id, faq_id, track, question, answer, category, sort_order, status, created_at, updated_at)
  // Constraint: UNIQUE (faq_id)
  // ==========================================
  async getFaqs(track = 'all', includeInactive = true) {
    const wanted = (track === 'forensics' || track === 'digital-forensics' || track === 'ci') ? 'investigation' : track;
    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('faqs').select('*').order('sort_order', { ascending: true });
        if (wanted !== 'all') {
          query = query.or(`track.eq.${wanted},track.eq.general,track.eq.both,track.eq.all`);
        }
        if (!includeInactive) query = query.eq('status', 'active');
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          return data.map(f => ({
            id: f.faq_id || String(f.id),
            faq_id: f.faq_id || String(f.id),
            track: f.track,
            question: f.question,
            answer: f.answer,
            category: f.category || 'General',
            order: Number(f.sort_order) || 1,
            sort_order: Number(f.sort_order) || 1,
            status: f.status || 'active',
            active: f.status === 'active',
            created_at: f.created_at,
            updated_at: f.updated_at,
          }));
        }
        if (error) {
          console.error('[Supabase Error] getFaqs:', error.message);
        }
      } catch (e) {
        console.warn('Supabase faqs fallback:', e.message);
      }
    }
    let list = readJson('faqs.json', []);
    if (!includeInactive) {
      list = list.filter(f => (f.status ? f.status === 'active' : f.active !== false));
    }
    if (wanted !== 'all') {
      list = list.filter(f => f.track === wanted || f.track === track || f.track === 'all' || f.track === 'both' || f.track === 'general');
    }
    list.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    return list;
  },

  async saveFaq(data, id = null) {
    const list = readJson('faqs.json', []);
    const faqId = String(data.faq_id || id || data.id || `faq-${Date.now()}`);
    const isInactive = data.status === 'inactive' || data.active === false;
    const status = isInactive ? 'inactive' : 'active';
    const now = new Date().toISOString();
    const rawTrack = data.track || 'general';
    const track = ['investigation', 'cyber', 'general'].includes(rawTrack)
      ? rawTrack
      : (rawTrack === 'forensics' ? 'investigation' : 'general');

    const item = {
      ...data,
      id: faqId,
      faq_id: faqId,
      track,
      status,
      active: !isInactive,
      order: Number(data.order || data.sort_order) || 1,
      category: data.category || 'General',
      updated_at: now,
    };

    const idx = list.findIndex(f => String(f.id) === String(faqId) || String(f.faq_id) === String(faqId));
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...item };
    } else {
      item.created_at = now;
      list.push(item);
    }
    writeJson('faqs.json', list);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          faq_id: String(faqId),
          track: track,
          question: item.question || '',
          answer: item.answer || '',
          category: item.category,
          sort_order: item.order,
          status: status,
          updated_at: now,
        };

        let existing = null;
        if (id && !isNaN(Number(id))) {
          const { data: byId } = await supabase.from('faqs').select('id, faq_id').eq('id', Number(id)).maybeSingle();
          if (byId) existing = byId;
        }
        if (!existing) {
          const { data: byFaqId } = await supabase.from('faqs').select('id, faq_id').eq('faq_id', faqId).maybeSingle();
          if (byFaqId) existing = byFaqId;
        }

        let res;
        if (existing) {
          dbRow.faq_id = existing.faq_id || dbRow.faq_id;
          res = await supabase.from('faqs').update(dbRow).eq('id', existing.id);
        } else {
          res = await supabase.from('faqs').upsert([dbRow], { onConflict: 'faq_id' });
        }

        if (res && res.error) {
          console.error('[Supabase Error] saveFaq:', res.error.message);
        } else {
          console.log(`✅ FAQ [${faqId}] saved to Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase saveFaq fallback:', e.message);
      }
    }
    return item;
  },

  async deleteFaq(id) {
    let list = readJson('faqs.json', []);
    list = list.filter(f => String(f.id) !== String(id) && String(f.faq_id) !== String(id));
    writeJson('faqs.json', list);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('faqs').delete().eq('faq_id', String(id));
        if (typeof id === 'number' || !isNaN(Number(id))) {
          await supabase.from('faqs').delete().eq('id', Number(id));
        }
      } catch (e) {
        console.warn('Supabase deleteFaq fallback:', e.message);
      }
    }
    return true;
  },

  async toggleFaqStatus(id) {
    if (isSupabaseConfigured) {
      try {
        let res = await supabase.from('faqs').select('*').eq('faq_id', String(id)).maybeSingle();
        if (!res.data && !isNaN(Number(id))) {
          res = await supabase.from('faqs').select('*').eq('id', Number(id)).maybeSingle();
        }
        if (res.data) {
          const nextStatus = res.data.status === 'active' ? 'inactive' : 'active';
          await supabase
            .from('faqs')
            .update({ status: nextStatus, updated_at: new Date().toISOString() })
            .eq('id', res.data.id);
          return {
            ...res.data,
            id: res.data.faq_id || String(res.data.id),
            status: nextStatus,
            active: nextStatus === 'active',
          };
        }
      } catch (e) {
        console.warn('Supabase toggleFaqStatus fallback:', e.message);
      }
    }
    const list = readJson('faqs.json', []);
    const item = list.find(f => String(f.id) === String(id) || String(f.faq_id) === String(id));
    if (!item) return null;
    const isCurrentlyActive = (item.status === 'active' || item.active === true) && item.status !== 'inactive';
    item.status = isCurrentlyActive ? 'inactive' : 'active';
    item.active = !isCurrentlyActive;
    item.updated_at = new Date().toISOString();
    writeJson('faqs.json', list);
    return item;
  },

  // ==========================================
  // LEGAL POLICIES
  // Table: legal_policies (id, policy_key, title, badge, last_updated, lead_summary, content, created_at, updated_at)
  // Constraint: UNIQUE (policy_key)
  // ==========================================
  async getLegalPolicies() {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('legal_policies').select('*');
        if (!error && data && data.length > 0) {
          const map = {};
          data.forEach(p => {
            map[p.policy_key] = {
              ...p,
              key: p.policy_key,
              summary: p.lead_summary,
            };
          });
          return map;
        }
      } catch (e) {
        console.warn('Supabase legal_policies fallback:', e.message);
      }
    }
    return readJson('legal_policies.json', {});
  },

  async getLegalPolicy(key = 'privacy') {
    const all = await this.getLegalPolicies();
    return all[key] || null;
  },

  async saveLegalPolicy(key, data) {
    const all = await this.getLegalPolicies();
    const now = new Date().toISOString();
    const item = { ...data, key, policy_key: key, updated_at: now };
    all[key] = item;
    writeJson('legal_policies.json', all);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          policy_key: key,
          title: item.title || '',
          badge: item.badge || '',
          last_updated: item.last_updated || new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
          lead_summary: item.lead_summary || item.summary || '',
          content: item.content || null,
          updated_at: now,
        };
        const { error } = await supabase.from('legal_policies').upsert([dbRow], { onConflict: 'policy_key' });
        if (error) {
          console.error('[Supabase Error] saveLegalPolicy:', error.message);
        } else {
          console.log(`✅ Legal Policy [${key}] saved to Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase saveLegalPolicy fallback:', e.message);
      }
    }
    return item;
  },

  // ==========================================
  // ADMINS & PROFILE
  // Primary Table: Supabase "admins"
  // Columns: (id, username, name, email, password_hash, role, two_fa_secret, two_fa_enabled, backup_codes, created_at, updated_at)
  // Constraint: UNIQUE (username), UNIQUE (email)
  // ==========================================
  _setMemoryAdmins(admins = {}) {
    inMemoryTestAdmins = { ...admins };
  },

  async getAdmins() {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('admins').select('*');
        if (!error && data && data.length > 0) {
          const map = {};
          data.forEach(a => {
            const key = a.username || a.email;
            if (key) {
              map[key] = {
                ...a,
                two_fa_enabled: Boolean(a.two_fa_enabled === 1 || a.two_fa_enabled === true || a.two_fa_enabled === '1'),
              };
            }
          });
          return map;
        }
      } catch (e) {
        console.warn('Supabase admins fallback:', e.message);
      }
    }
    return inMemoryTestAdmins;
  },

  async getAdmin(username) {
    if (!username) return null;
    const norm = String(username).toLowerCase().trim();

    if (isSupabaseConfigured) {
      try {
        let res = await supabase
          .from('admins')
          .select('*')
          .ilike('username', norm)
          .maybeSingle();

        if (!res.data) {
          res = await supabase
            .from('admins')
            .select('*')
            .ilike('email', norm)
            .maybeSingle();
        }

        if (!res.error && res.data) {
          return {
            ...res.data,
            two_fa_enabled: Boolean(res.data.two_fa_enabled === 1 || res.data.two_fa_enabled === true || res.data.two_fa_enabled === '1'),
          };
        }
      } catch (e) {
        console.warn('Supabase getAdmin fallback:', e.message);
      }
    }

    const all = await this.getAdmins();
    if (all[username]) return all[username];
    const key = Object.keys(all).find(k => k.toLowerCase().trim() === norm);
    return key ? all[key] : null;
  },

  async saveAdmin(adminData) {
    const username = adminData.username;
    const now = new Date().toISOString();

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          username: adminData.username,
          name: adminData.name || '',
          email: adminData.email || adminData.username,
          password_hash: adminData.password_hash,
          role: adminData.role || 'admin',
          two_fa_secret: adminData.two_fa_secret || null,
          two_fa_enabled: adminData.two_fa_enabled ? 1 : 0,
          updated_at: now,
        };
        const existing = await this.getAdmin(adminData.username);
        let res;
        if (existing && existing.id) {
          res = await supabase.from('admins').update(dbRow).eq('id', existing.id).select().maybeSingle();
        } else {
          res = await supabase.from('admins').upsert([dbRow], { onConflict: 'username' }).select().maybeSingle();
        }

        if (res && res.error) {
          console.error('[Supabase Error] saveAdmin:', res.error.message);
        } else {
          console.log(`✅ Admin [${username}] saved to Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase saveAdmin fallback:', e.message);
      }
      return { ...adminData, updated_at: now };
    }

    inMemoryTestAdmins[username] = { ...adminData, updated_at: now };
    return inMemoryTestAdmins[username];
  },

  async updateAdminProfile(currentUsername, newUsername, email, passwordHash = null, name = null) {
    const current = await this.getAdmin(currentUsername);
    if (!current) return null;

    const now = new Date().toISOString();
    const updated = {
      ...current,
      username: newUsername,
      email,
      name: name || current.name,
      password_hash: passwordHash || current.password_hash,
      updated_at: now,
    };

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          username: newUsername,
          name: updated.name,
          email: updated.email,
          password_hash: updated.password_hash,
          role: updated.role || 'admin',
          two_fa_secret: updated.two_fa_secret || null,
          two_fa_enabled: updated.two_fa_enabled ? 1 : 0,
          updated_at: now,
        };

        let res;
        if (current.id) {
          res = await supabase.from('admins').update(dbRow).eq('id', current.id);
        } else {
          res = await supabase.from('admins').update(dbRow).ilike('username', currentUsername);
        }

        if (res && res.error) {
          console.error('[Supabase Error] updateAdminProfile:', res.error.message);
        } else {
          console.log(`✅ Admin profile [${newUsername}] updated in Supabase.`);
        }
      } catch (e) {
        console.warn('Supabase updateAdminProfile fallback:', e.message);
      }
      return updated;
    }

    if (inMemoryTestAdmins[currentUsername]) {
      delete inMemoryTestAdmins[currentUsername];
      inMemoryTestAdmins[newUsername] = updated;
    }
    return updated;
  },

  // ==========================================
  // 2FA STORAGE
  // Primary Table: Supabase "admins"
  // Columns: two_fa_secret, two_fa_enabled, backup_codes
  // ==========================================
  async get2FAData(username) {
    if (!username) return null;
    const norm = String(username).toLowerCase().trim();

    if (isSupabaseConfigured) {
      try {
        let res = await supabase
          .from('admins')
          .select('two_fa_secret, two_fa_enabled, backup_codes')
          .ilike('username', norm)
          .maybeSingle();

        if (res.error && res.error.message && res.error.message.includes('backup_codes')) {
          res = await supabase
            .from('admins')
            .select('two_fa_secret, two_fa_enabled')
            .ilike('username', norm)
            .maybeSingle();
        }

        if (!res.data) {
          res = await supabase
            .from('admins')
            .select('two_fa_secret, two_fa_enabled, backup_codes')
            .ilike('email', norm)
            .maybeSingle();

          if (res.error && res.error.message && res.error.message.includes('backup_codes')) {
            res = await supabase
              .from('admins')
              .select('two_fa_secret, two_fa_enabled')
              .ilike('email', norm)
              .maybeSingle();
          }
        }

        if (!res.error && res.data && res.data.two_fa_secret) {
          let backupCodes = [];
          if (res.data.backup_codes) {
            try {
              backupCodes = typeof res.data.backup_codes === 'string' ? JSON.parse(res.data.backup_codes) : res.data.backup_codes;
            } catch (e) {
              backupCodes = [];
            }
          }
          return {
            username: norm,
            secret_encrypted: res.data.two_fa_secret,
            enabled: Boolean(res.data.two_fa_enabled === 1 || res.data.two_fa_enabled === true || res.data.two_fa_enabled === '1'),
            backup_codes: Array.isArray(backupCodes) ? backupCodes : [],
          };
        }
      } catch (e) {
        console.warn('Supabase get2FAData fallback:', e.message);
      }
    }

    const store = readSecurityJson('admin_2fa.json', { version: 1, records: [] });
    const records = Array.isArray(store.records) ? store.records : [];
    let localRecord = records.find(r => r.username && r.username.toLowerCase().trim() === norm) || null;
    return localRecord;
  },

  async save2FAData(username, record) {
    const norm = String(username || '').toLowerCase().trim();
    const now = new Date().toISOString();
    const isEnabled = Boolean(record.enabled === true || record.enabled === 1 || record.enabled === '1');
    const item = { ...record, username: norm, enabled: isEnabled, updated_at: now };

    if (isSupabaseConfigured) {
      try {
        const updatePayload = {
          two_fa_secret: record.secret_encrypted || null,
          two_fa_enabled: isEnabled ? 1 : 0,
          backup_codes: Array.isArray(record.backup_codes) ? JSON.stringify(record.backup_codes) : null,
          updated_at: now,
        };

        const admin = await this.getAdmin(norm);
        let res;
        if (admin && admin.id) {
          res = await supabase.from('admins').update(updatePayload).eq('id', admin.id).select();
          if (res.error && res.error.message && res.error.message.includes('backup_codes')) {
            delete updatePayload.backup_codes;
            res = await supabase.from('admins').update(updatePayload).eq('id', admin.id).select();
          }
        } else {
          res = await supabase.from('admins').update(updatePayload).ilike('username', norm).select();
          if (res.error && res.error.message && res.error.message.includes('backup_codes')) {
            delete updatePayload.backup_codes;
            res = await supabase.from('admins').update(updatePayload).ilike('username', norm).select();
          }
          if (!res.data || res.data.length === 0) {
            res = await supabase.from('admins').update(updatePayload).ilike('email', norm).select();
          }
        }

        if (res && res.error) {
          console.error('Supabase save2FAData failed:', res.error.message);
        } else {
          console.log(`✅ Admin 2FA status synced to Supabase admins table for [${norm}].`);
        }
      } catch (e) {
        console.warn('Supabase save2FAData fallback:', e.message);
      }
    }

    const store = readSecurityJson('admin_2fa.json', { version: 1, records: [] });
    let records = Array.isArray(store.records) ? store.records : [];
    const idx = records.findIndex(r => r.username && r.username.toLowerCase().trim() === norm);
    if (idx >= 0) {
      records[idx] = item;
    } else {
      records.push(item);
    }
    store.records = records;
    writeSecurityJson('admin_2fa.json', store);

    return item;
  },

  async delete2FAData(username) {
    const norm = String(username || '').toLowerCase().trim();
    const now = new Date().toISOString();

    if (isSupabaseConfigured) {
      try {
        const updatePayload = {
          two_fa_secret: null,
          two_fa_enabled: 0,
          backup_codes: null,
          updated_at: now,
        };

        const admin = await this.getAdmin(norm);
        let res;
        if (admin && admin.id) {
          res = await supabase.from('admins').update(updatePayload).eq('id', admin.id);
          if (res.error && res.error.message && res.error.message.includes('backup_codes')) {
            delete updatePayload.backup_codes;
            res = await supabase.from('admins').update(updatePayload).eq('id', admin.id);
          }
        } else {
          res = await supabase.from('admins').update(updatePayload).ilike('username', norm);
          if (res.error && res.error.message && res.error.message.includes('backup_codes')) {
            delete updatePayload.backup_codes;
            res = await supabase.from('admins').update(updatePayload).ilike('username', norm);
          }
          if (res.error) {
            res = await supabase.from('admins').update(updatePayload).ilike('email', norm);
          }
        }

        console.log(`✅ Admin 2FA disabled in Supabase admins table for [${norm}].`);
      } catch (e) {
        console.warn('Supabase delete2FAData fallback:', e.message);
      }
    }

    const store = readSecurityJson('admin_2fa.json', { version: 1, records: [] });
    let records = Array.isArray(store.records) ? store.records : [];
    store.records = records.filter(r => r.username && r.username.toLowerCase().trim() !== norm);
    writeSecurityJson('admin_2fa.json', store);

    return true;
  },

  // ==========================================
  // AUDIT LOGS
  // Written to storage/security/security_audit.log
  // ==========================================
  async addAuditLog(adminId, action, details = {}, ip = '', userAgent = '') {
    const logItem = {
      admin_id: adminId,
      action,
      details,
      ip_address: ip,
      user_agent: userAgent,
      created_at: new Date().toISOString(),
    };
    try {
      const line = `[${logItem.created_at}] [${ip}] [${adminId}] ${action}: ${JSON.stringify(details)}\n`;
      fs.appendFileSync(path.join(SECURITY_DIR, 'security_audit.log'), line);
    } catch (e) { }
    return logItem;
  },

  // ==========================================
  // CONTACT LEADS (Inquiries submitted from website)
  // Table: contact_leads (id, name, email, phone, service, message, ip_address, source, sheet_synced, created_at)
  // ==========================================
  async getLeads() {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('contact_leads')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          return data.map(l => ({
            id: String(l.id),
            db_id: l.id,
            name: l.name,
            email: l.email,
            phone: l.phone,
            service: l.service,
            message: l.message,
            ip: l.ip_address,
            source: l.source || 'website',
            sheet_synced: Boolean(l.sheet_synced),
            created_at: l.created_at,
          }));
        }
      } catch (e) {
        console.warn('Supabase contact_leads fallback:', e.message);
      }
    }
    return readJson('leads.json', []);
  },

  async saveLead(leadData) {
    const list = readJson('leads.json', []);
    const now = new Date().toISOString();
    const lead = {
      id: `lead_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      ...leadData,
      created_at: now,
    };
    list.unshift(lead);
    writeJson('leads.json', list);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          name: lead.name,
          email: lead.email,
          phone: lead.phone,
          service: lead.service,
          message: lead.message,
          ip_address: lead.ip || '',
          source: lead.source || 'website',
          sheet_synced: lead.sheet_synced ? 1 : 0,
          created_at: now,
        };
        const { data, error } = await supabase.from('contact_leads').insert([dbRow]).select();
        if (error) {
          console.error('[Supabase Error] contact_leads insert failed:', error.message);
        } else if (data && data[0]) {
          lead.db_id = data[0].id;
          console.log(`✅ Confidential Contact Lead [${lead.name}] persisted to Supabase database (ID: ${data[0].id}).`);
        }
      } catch (e) {
        console.warn('Supabase saveLead fallback:', e.message);
      }
    }
    return lead;
  },

  async updateLeadSheetSynced(leadId, synced = true) {
    const list = readJson('leads.json', []);
    const idx = list.findIndex(l => l.id === leadId || String(l.db_id) === String(leadId));
    if (idx >= 0) {
      list[idx].sheet_synced = Boolean(synced);
      writeJson('leads.json', list);
    }

    if (isSupabaseConfigured) {
      try {
        if (typeof leadId === 'number' || !isNaN(Number(leadId))) {
          await supabase.from('contact_leads').update({ sheet_synced: synced ? 1 : 0 }).eq('id', Number(leadId));
        } else if (idx >= 0 && list[idx].email) {
          await supabase.from('contact_leads').update({ sheet_synced: synced ? 1 : 0 }).eq('email', list[idx].email);
        }
      } catch (e) { }
    }
  },

  // ==========================================
  // FILE UPLOADS
  // Uploads to Supabase Storage bucket 'uploads' + local mirror
  // ==========================================
  async handleFileUpload(file, prefix = 'img') {
    if (!file) return null;
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif'];
    if (!allowed.includes(ext)) {
      throw new Error('Invalid file format. Allowed: JPG, PNG, WEBP, SVG, GIF');
    }

    const filename = `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;

    // Upload to Supabase Storage if configured
    if (isSupabaseConfigured) {
      try {
        const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'uploads';
        const { data, error } = await supabase.storage.from(bucket).upload(filename, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });
        if (!error && data) {
          const { data: pubUrl } = supabase.storage.from(bucket).getPublicUrl(filename);
          if (pubUrl && pubUrl.publicUrl) {
            console.log(`✅ File uploaded to Supabase Storage bucket [${bucket}]: ${filename}`);
            return pubUrl.publicUrl;
          }
        } else if (error) {
          console.warn('[Supabase Warning] storage upload:', error.message);
        }
      } catch (e) {
        console.warn('Supabase storage upload fallback:', e.message);
      }
    }

    // Local file fallback
    try {
      const destPath = path.join(UPLOADS_DIR, filename);
      fs.writeFileSync(destPath, file.buffer);
      const frontDest = path.resolve(__dirname, '../../../frontend/public/data/uploads', filename);
      fs.writeFileSync(frontDest, file.buffer);
    } catch (e) { }

    return `data/uploads/${filename}`;
  },

  // ==========================================
  // SEO MANAGEMENT (Admin-Created SEO Pages)
  // Primary Table: Supabase "seo_pages" + "seo_media"
  // Fallback: data/seo_pages.json + data/seo_media.json
  // ==========================================
  _normalizeSeoContent(rawContent, pageName = '') {
    const base = createEmptySeoContent(pageName);
    if (!rawContent || typeof rawContent !== 'object' || Array.isArray(rawContent)) {
      return base;
    }
    const rawCtas = Array.isArray(rawContent.ctas) ? rawContent.ctas : [];
    const ctas = [0, 1, 2].map((idx) => ({
      ...createDefaultCta(idx + 1),
      ...(rawCtas[idx] || {}),
    }));

    return {
      track: rawContent.track === 'forensics' ? 'forensics' : 'cyber',
      section_order: Array.isArray(rawContent.section_order) && rawContent.section_order.length > 0
        ? rawContent.section_order
        : base.section_order,
      hero: { ...base.hero, ...(rawContent.hero || {}) },
      ctas,
      certifications: {
        ...base.certifications,
        ...(rawContent.certifications || {}),
        items: Array.isArray(rawContent.certifications?.items) ? rawContent.certifications.items : [],
      },
      testimonials: {
        ...base.testimonials,
        ...(rawContent.testimonials || {}),
        items: Array.isArray(rawContent.testimonials?.items) ? rawContent.testimonials.items : [],
      },
      faqs: {
        ...base.faqs,
        ...(rawContent.faqs || {}),
        items: Array.isArray(rawContent.faqs?.items) ? rawContent.faqs.items : [],
      },
    };
  },

  async _loadAllSeoRecords() {
    const map = {};
    const localData = readJson('seo_pages.json', {});
    if (localData && typeof localData === 'object') {
      for (const [key, rec] of Object.entries(localData)) {
        if (rec && typeof rec === 'object') {
          map[key] = {
            ...rec,
            page_key: rec.page_key || key,
            draft_blocks: this._normalizeSeoContent(rec.draft_blocks || rec.draft_content, rec.page_name),
            published_blocks: this._normalizeSeoContent(rec.published_blocks || rec.published_content, rec.page_name),
          };
        }
      }
    }

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('seo_pages').select('*').order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          for (const row of data) {
            const base = map[row.page_key] || {};
            map[row.page_key] = {
              ...base,
              page_key: row.page_key,
              page_name: row.page_name || base.page_name || row.page_key,
              route_path: row.route_path || base.route_path || `/${row.page_key}`,
              draft_seo: row.draft_seo || base.draft_seo || {},
              published_seo: row.published_seo || base.published_seo || {},
              draft_blocks: this._normalizeSeoContent(row.draft_blocks || base.draft_blocks, row.page_name),
              published_blocks: this._normalizeSeoContent(row.published_blocks || base.published_blocks, row.page_name),
              status: row.status || 'draft',
              has_unpublished_changes: Boolean(row.has_unpublished_changes),
              published_at: row.published_at || base.published_at || null,
              created_at: row.created_at || base.created_at || null,
              updated_at: row.updated_at || base.updated_at || null,
            };
          }
        }
      } catch (e) {
        console.warn('Supabase seo_pages fallback:', e.message);
      }
    }

    return map;
  },

  async _persistSeoRecord(pageKey, record) {
    const all = readJson('seo_pages.json', {});
    all[pageKey] = record;
    writeJson('seo_pages.json', all);

    if (isSupabaseConfigured) {
      try {
        const dbRow = {
          page_key: record.page_key,
          page_name: record.page_name,
          route_path: record.route_path,
          draft_seo: record.draft_seo || {},
          published_seo: record.published_seo || {},
          draft_blocks: record.draft_blocks || {},
          published_blocks: record.published_blocks || {},
          status: record.status || 'draft',
          has_unpublished_changes: Boolean(record.has_unpublished_changes),
          published_at: record.published_at || null,
          updated_at: record.updated_at || new Date().toISOString(),
        };
        const { error } = await supabase.from('seo_pages').upsert([dbRow], { onConflict: 'page_key' });
        if (error) {
          console.error('[Supabase Error] persistSeoRecord:', error.message);
        }
      } catch (e) {
        console.warn('Supabase persistSeoRecord fallback:', e.message);
      }
    }
  },

  async getSeoPages(includeDrafts = false) {
    const map = await this._loadAllSeoRecords();
    const list = Object.values(map).filter((rec) => {
      const k = String(rec.page_key || '');
      return !k.startsWith('builtin:') && !k.startsWith('service:');
    });
    if (includeDrafts) {
      return list;
    }
    return list
      .filter((rec) => rec.status === 'published')
      .map((rec) => ({
        page_key: rec.page_key,
        page_name: rec.page_name,
        route_path: rec.route_path,
        seo: rec.published_seo || {},
        content: rec.published_blocks || {},
        published_at: rec.published_at,
      }));
  },

  async getSeoPage(pageKey, mode = 'published') {
    const rawKey = String(pageKey || '');
    if (rawKey.startsWith('builtin:') || rawKey.startsWith('service:')) return null;
    const map = await this._loadAllSeoRecords();
    const cleanKey = slugifySeoKey(pageKey) || pageKey;
    const rec = map[pageKey] || map[cleanKey];
    if (!rec) return null;

    if (mode === 'admin') {
      return rec;
    }

    if (mode === 'draft') {
      return {
        page_key: rec.page_key,
        page_name: rec.page_name,
        route_path: rec.route_path,
        seo: rec.draft_seo || rec.published_seo || {},
        content: rec.draft_blocks || rec.published_blocks || {},
        is_preview: true,
      };
    }

    if (rec.status !== 'published') return null;

    return {
      page_key: rec.page_key,
      page_name: rec.page_name,
      route_path: rec.route_path,
      seo: rec.published_seo || {},
      content: rec.published_blocks || {},
      published_at: rec.published_at,
    };
  },

  async createSeoPage(payload = {}) {
    const map = await this._loadAllSeoRecords();
    const record = buildNewSeoPageRecord(payload);
    if (map[record.page_key]) {
      const suffix = Date.now().toString().slice(-4);
      record.page_key = `${record.page_key}-${suffix}`;
      record.route_path = `/${record.page_key}`;
      record.draft_seo.url_slug = record.page_key;
      record.draft_seo.canonical_url = `https://cyberkovai.com/${record.page_key}`;
      record.published_seo = JSON.parse(JSON.stringify(record.draft_seo));
    }
    await this._persistSeoRecord(record.page_key, record);
    return record;
  },

  async saveSeoPageDraft(pageKey, payload = {}) {
    const map = await this._loadAllSeoRecords();
    const existing = map[pageKey];
    if (!existing) {
      return null;
    }

    const now = new Date().toISOString();
    const nextSeo = payload.draft_seo || payload.seo || existing.draft_seo || {};
    const nextContent = this._normalizeSeoContent(
      payload.draft_blocks || payload.draft_content || payload.content || existing.draft_blocks,
      payload.page_name || existing.page_name
    );

    const updated = {
      ...existing,
      page_name: payload.page_name || existing.page_name,
      route_path: payload.route_path || existing.route_path || `/${pageKey}`,
      draft_seo: nextSeo,
      draft_blocks: nextContent,
      has_unpublished_changes: true,
      updated_at: now,
    };

    await this._persistSeoRecord(pageKey, updated);
    return updated;
  },

  async publishSeoPage(pageKey, payload = null) {
    const record = payload
      ? await this.saveSeoPageDraft(pageKey, payload)
      : await this.getSeoPage(pageKey, 'admin');
    if (!record) return null;

    const now = new Date().toISOString();
    const published = {
      ...record,
      published_seo: JSON.parse(JSON.stringify(record.draft_seo || {})),
      published_blocks: JSON.parse(JSON.stringify(record.draft_blocks || {})),
      status: 'published',
      has_unpublished_changes: false,
      published_at: now,
      updated_at: now,
    };

    await this._persistSeoRecord(pageKey, published);
    return published;
  },

  async discardSeoPageDraft(pageKey) {
    const existing = await this.getSeoPage(pageKey, 'admin');
    if (!existing) return null;

    const now = new Date().toISOString();
    const reverted = {
      ...existing,
      draft_seo: JSON.parse(JSON.stringify(existing.published_seo || {})),
      draft_blocks: JSON.parse(JSON.stringify(existing.published_blocks || {})),
      has_unpublished_changes: false,
      updated_at: now,
    };

    await this._persistSeoRecord(pageKey, reverted);
    return reverted;
  },

  async deleteSeoPage(pageKey) {
    const all = readJson('seo_pages.json', {});
    const existed = Boolean(all[pageKey]);
    if (all[pageKey]) {
      delete all[pageKey];
      writeJson('seo_pages.json', all);
    }

    if (isSupabaseConfigured) {
      try {
        await supabase.from('seo_pages').delete().eq('page_key', pageKey);
      } catch (e) {
        console.warn('Supabase deleteSeoPage fallback:', e.message);
      }
    }
    return existed;
  },

  async recordSeoMedia(meta) {
    const list = readJson('seo_media.json', []);
    const item = {
      id: Date.now(),
      page_key: meta.page_key || null,
      url: meta.url,
      filename: meta.filename || '',
      original_name: meta.original_name || '',
      mime_type: meta.mime_type || '',
      size_bytes: Number(meta.size_bytes || 0),
      alt_text: meta.alt_text || '',
      created_at: new Date().toISOString(),
    };
    list.unshift(item);
    writeJson('seo_media.json', list.slice(0, 200));

    if (isSupabaseConfigured) {
      try {
        await supabase.from('seo_media').insert([{
          page_key: item.page_key,
          url: item.url,
          filename: item.filename,
          original_name: item.original_name,
          mime_type: item.mime_type,
          size_bytes: item.size_bytes,
          alt_text: item.alt_text,
          created_at: item.created_at,
        }]);
      } catch (e) {
        console.warn('Supabase seo_media fallback:', e.message);
      }
    }
    return item;
  },

  async getSeoMediaList() {
    const byUrl = new Map();
    const addItem = (entry) => {
      if (!entry || !entry.url) return;
      if (!byUrl.has(entry.url)) {
        byUrl.set(entry.url, {
          id: entry.id || entry.url,
          url: entry.url,
          filename: entry.filename || entry.url.split('/').pop(),
          originalName: entry.original_name || entry.originalName || entry.filename || entry.url.split('/').pop(),
          mimeType: entry.mime_type || entry.mimeType || '',
          sizeBytes: Number(entry.size_bytes || entry.sizeBytes || 0),
          created_at: entry.created_at || null,
        });
      }
    };

    if (isSupabaseConfigured) {
      // 1. Fetch files directly from Supabase Storage bucket ('uploads')
      try {
        const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'uploads';
        const { data: storageFiles, error: listErr } = await supabase.storage
          .from(bucket)
          .list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });

        if (!listErr && Array.isArray(storageFiles)) {
          for (const f of storageFiles) {
            if (!f || !f.name || f.id === null) continue;
            const ext = path.extname(f.name).toLowerCase();
            if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;
            const { data: pub } = supabase.storage.from(bucket).getPublicUrl(f.name);
            if (pub?.publicUrl) {
              addItem({
                id: f.id || pub.publicUrl,
                url: pub.publicUrl,
                filename: f.name,
                original_name: f.name,
                mime_type: f.metadata?.mimetype || (ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'),
                size_bytes: Number(f.metadata?.size || 0),
                created_at: f.created_at || f.updated_at || null,
              });
            }
          }
        }
      } catch (e) {
        console.warn('Supabase storage list fallback:', e.message);
      }

      // 2. Also merge metadata from seo_media table
      try {
        const { data, error } = await supabase
          .from('seo_media')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200);
        if (!error && Array.isArray(data)) {
          data.forEach(addItem);
        }
      } catch (e) {
        console.warn('Supabase getSeoMediaList fallback:', e.message);
      }
    }

    const localMedia = readJson('seo_media.json', []);
    if (Array.isArray(localMedia)) {
      localMedia.forEach(addItem);
    }

    // Also include local data/uploads images so any previously uploaded files are reusable
    try {
      if (fs.existsSync(UPLOADS_DIR)) {
        const files = fs.readdirSync(UPLOADS_DIR);
        for (const f of files) {
          const ext = path.extname(f).toLowerCase();
          if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
            const stat = fs.statSync(path.join(UPLOADS_DIR, f));
            addItem({
              url: `data/uploads/${f}`,
              filename: f,
              original_name: f,
              mime_type: ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg',
              size_bytes: stat.size,
              created_at: stat.mtime.toISOString(),
            });
          }
        }
      }
    } catch (e) { }

    return Array.from(byUrl.values());
  },

  getBuiltinPageDefaults() {
    const siteUrl = (process.env.SITE_URL || process.env.FRONTEND_URL || 'https://cyberkovai.com')
      .split(/[\s,]+/)[0]
      .replace(/\/+$/, '') || 'https://cyberkovai.com';
    return [
      {
        page_key: 'portal',
        page_name: 'Home / Portal Page',
        default_slug: '',
        default_route: '/',
        seo_title: 'Cyber Kovai | Cybersecurity & Digital Forensics',
        meta_description: 'Cyber Kovai delivers offensive cybersecurity, VAPT, cloud security, and court-admissible digital forensics & cybercrime investigations.',
        canonical_url: `${siteUrl}/`,
      },
      {
        page_key: 'cyber-security',
        page_name: 'Cyber Security',
        default_slug: 'cyber-security',
        default_route: '/cyber-security',
        seo_title: 'Cyber Security Services | Cyber Kovai',
        meta_description: 'Enterprise penetration testing, VAPT, cloud security posture management, API security, and vCISO advisory by Cyber Kovai.',
        canonical_url: `${siteUrl}/cyber-security`,
      },
      {
        page_key: 'forensics',
        page_name: 'Digital Forensics & Investigation',
        default_slug: 'cyber-intelligence',
        default_route: '/cyber-intelligence',
        seo_title: 'Digital Forensics & Cyber Investigations | Cyber Kovai',
        meta_description: 'Confidential digital forensics, OSINT investigations, cyber fraud tracing, and digital evidence preservation by Cyber Kovai.',
        canonical_url: `${siteUrl}/cyber-intelligence`,
      },
      {
        page_key: 'about',
        page_name: 'About Us',
        default_slug: 'about',
        default_route: '/about',
        seo_title: 'About Us | Cyber Kovai',
        meta_description: 'Learn about Cyber Kovai, our cybersecurity and digital investigation specialists, methodology, and enterprise assurance.',
        canonical_url: `${siteUrl}/about`,
      },
      {
        page_key: 'team',
        page_name: 'Our Team',
        default_slug: 'team',
        default_route: '/team',
        seo_title: 'Our Team | Cyber Kovai',
        meta_description: 'Meet the certified cybersecurity analysts, penetration testers, and digital forensic investigators at Cyber Kovai.',
        canonical_url: `${siteUrl}/team`,
      },
      {
        page_key: 'contact',
        page_name: 'Contact Us',
        default_slug: 'contact',
        default_route: '/contact',
        seo_title: 'Contact Us | Cyber Kovai',
        meta_description: 'Contact Cyber Kovai for 24/7 incident response, penetration testing, VAPT audits, and confidential digital investigations.',
        canonical_url: `${siteUrl}/contact`,
      },
      {
        page_key: 'cyber-investigation-hub',
        page_name: 'Cyber & Investigation Hub',
        default_slug: 'cyber-investigation-hub',
        default_route: '/cyber-investigation-hub',
        seo_title: 'Cyber & Investigation Hub | Cyber Kovai',
        meta_description: 'Browse specialized Cyber Kovai cybersecurity, threat intelligence, and digital forensic resource pages.',
        canonical_url: `${siteUrl}/cyber-investigation-hub`,
      },
      {
        page_key: 'privacy-policy',
        page_name: 'Privacy Policy',
        default_slug: 'privacy-policy',
        default_route: '/privacy-policy',
        seo_title: 'Privacy Policy | Cyber Kovai',
        meta_description: 'Read Cyber Kovai privacy policy detailing how client data, investigation confidentiality, and security records are protected.',
        canonical_url: `${siteUrl}/privacy-policy`,
      },
      {
        page_key: 'terms-conditions',
        page_name: 'Terms & Conditions',
        default_slug: 'terms-conditions',
        default_route: '/terms-conditions',
        seo_title: 'Terms & Conditions | Cyber Kovai',
        meta_description: 'Review Cyber Kovai terms and conditions governing cybersecurity assessments, digital forensics, and advisory engagements.',
        canonical_url: `${siteUrl}/terms-conditions`,
      },
      {
        page_key: 'security-disclosure',
        page_name: 'Security Disclosure',
        default_slug: 'security-disclosure',
        default_route: '/security-disclosure',
        seo_title: 'Security Disclosure | Cyber Kovai',
        meta_description: 'Responsible vulnerability disclosure policy and security reporting guidelines for Cyber Kovai.',
        canonical_url: `${siteUrl}/security-disclosure`,
      },
    ];
  },

  async getBuiltinPagesSeo() {
    const defaults = this.getBuiltinPageDefaults().map((d) => ({ ...d, page_type: 'standard' }));

    const [cyberMap, invList, map] = await Promise.all([
      this.getCyberServices(true).catch(() => ({})),
      this.getInvestigationServices(true).catch(() => []),
      this._loadAllSeoRecords(),
    ]);

    const seenServiceKeys = new Set();
    const serviceDefs = [];

    if (cyberMap && typeof cyberMap === 'object') {
      for (const svc of Object.values(cyberMap)) {
        if (!svc?.slug) continue;
        const key = `service:${svc.slug}`;
        if (seenServiceKeys.has(key)) continue;
        seenServiceKeys.add(key);
        serviceDefs.push({
          page_key: key,
          page_type: 'cyber-service',
          service_slug: svc.slug,
          page_name: svc.title || svc.slug,
          default_slug: `services/${svc.slug}`,
          default_route: `/services/${svc.slug}`,
          seo_title: `${svc.title || svc.slug} | Cyber Kovai`,
          meta_description: svc.short_desc || svc.tagline || '',
          canonical_url: '',
        });
      }
    }

    if (Array.isArray(invList)) {
      for (const svc of invList) {
        if (!svc?.slug) continue;
        const key = `service:${svc.slug}`;
        if (seenServiceKeys.has(key)) continue;
        seenServiceKeys.add(key);
        serviceDefs.push({
          page_key: key,
          page_type: 'investigation-service',
          service_slug: svc.slug,
          page_name: svc.title || svc.slug,
          default_slug: `services/${svc.slug}`,
          default_route: `/services/${svc.slug}`,
          seo_title: `${svc.title || svc.slug} | Cyber Kovai`,
          meta_description: svc.short_desc || svc.description || svc.tagline || '',
          canonical_url: '',
        });
      }
    }

    const siteUrl = (process.env.SITE_URL || process.env.FRONTEND_URL || 'https://cyberkovai.com')
      .split(/[\s,]+/)[0]
      .replace(/\/+$/, '') || 'https://cyberkovai.com';

    const sanitizeSlug = (val, fallback) => {
      if (typeof val !== 'string') return fallback;
      const withoutDomain = val.replace(/^https?:\/\/[^/]+/i, '');
      const cleaned = withoutDomain
        .toLowerCase()
        .trim()
        .replace(/[?#].*$/, '')
        .replace(/^\/+|\/+$/g, '')
        .replace(/[^a-z0-9/-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/\/+/g, '/')
        .replace(/^[-/]+|[-/]+$/g, '');
      return cleaned || fallback;
    };

    const allDefs = [...defaults, ...serviceDefs];
    const usedRoutes = new Set();

    return allDefs.map((def) => {
      const storageKey = def.page_key.startsWith('service:') ? def.page_key : `builtin:${def.page_key}`;
      const stored = map[storageKey];
      const seo = stored?.published_seo || stored?.draft_seo || {};

      let customSlug = def.page_key === 'portal'
        ? ''
        : sanitizeSlug(typeof seo.url_slug === 'string' ? seo.url_slug : def.default_slug, def.default_slug);

      let routePath = customSlug ? `/${customSlug}` : def.default_route;
      if (usedRoutes.has(routePath)) {
        customSlug = def.default_slug;
        routePath = def.default_route;
      }
      usedRoutes.add(routePath);

      const rawCanonical = typeof seo.canonical_url === 'string' ? seo.canonical_url.trim() : '';
      const canonicalUrl = /^https?:\/\/[^/]+/i.test(rawCanonical)
        ? rawCanonical
        : `${siteUrl}${routePath === '/' ? '/' : routePath}`;

      return {
        page_key: def.page_key,
        page_type: def.page_type,
        service_slug: def.service_slug || null,
        page_name: def.page_name,
        default_slug: def.default_slug,
        default_route: def.default_route,
        url_slug: customSlug,
        route_path: routePath,
        seo_title: (seo.seo_title && String(seo.seo_title).trim()) || def.seo_title,
        meta_description: (seo.meta_description && String(seo.meta_description).trim()) || def.meta_description,
        canonical_url: canonicalUrl,
        updated_at: stored?.updated_at || null,
      };
    });
  },

  async saveBuiltinPageSeo(pageKey, payload = {}) {
    let def = this.getBuiltinPageDefaults().find((d) => d.page_key === pageKey);
    let pageType = 'standard';
    let serviceSlug = null;

    if (!def && String(pageKey || '').startsWith('service:')) {
      const svcSlug = String(pageKey).slice('service:'.length);
      const [cyberMap, invList] = await Promise.all([
        this.getCyberServices(true).catch(() => ({})),
        this.getInvestigationServices(true).catch(() => []),
      ]);
      const cyberSvc = cyberMap?.[svcSlug];
      const invSvc = Array.isArray(invList) ? invList.find((s) => s.slug === svcSlug) : null;
      const svc = cyberSvc || invSvc;
      if (svc) {
        pageType = cyberSvc ? 'cyber-service' : 'investigation-service';
        serviceSlug = svc.slug;
        def = {
          page_key: `service:${svc.slug}`,
          page_name: svc.title || svc.slug,
          default_slug: `services/${svc.slug}`,
          default_route: `/services/${svc.slug}`,
          seo_title: `${svc.title || svc.slug} | Cyber Kovai`,
          meta_description: svc.short_desc || svc.description || svc.tagline || '',
          canonical_url: '',
        };
      }
    }

    if (!def) return null;

    const siteUrl = (process.env.SITE_URL || process.env.FRONTEND_URL || 'https://cyberkovai.com')
      .split(/[\s,]+/)[0]
      .replace(/\/+$/, '') || 'https://cyberkovai.com';

    const rawSlug = payload.url_slug !== undefined ? String(payload.url_slug) : def.default_slug;
    const cleanSlug = rawSlug
      .replace(/^https?:\/\/[^/]+/i, '')
      .toLowerCase()
      .trim()
      .replace(/[?#].*$/, '')
      .replace(/^\/+|\/+$/g, '')
      .replace(/[^a-z0-9/-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/\/+/g, '/')
      .replace(/^[-/]+|[-/]+$/g, '');

    const finalSlug = def.page_key === 'portal' ? '' : (cleanSlug || def.default_slug);
    const routePath = finalSlug ? `/${finalSlug}` : def.default_route;
    const rawCanonical = payload.canonical_url !== undefined ? String(payload.canonical_url).trim() : '';
    const finalCanonical = /^https?:\/\/[^/]+/i.test(rawCanonical)
      ? rawCanonical
      : `${siteUrl}${routePath === '/' ? '/' : routePath}`;

    const seoObj = {
      url_slug: finalSlug,
      seo_title: payload.seo_title !== undefined ? String(payload.seo_title) : def.seo_title,
      meta_description: payload.meta_description !== undefined ? String(payload.meta_description) : def.meta_description,
      canonical_url: finalCanonical,
    };

    const now = new Date().toISOString();
    const storageKey = def.page_key.startsWith('service:') ? def.page_key : `builtin:${def.page_key}`;
    const existing = (await this._loadAllSeoRecords())[storageKey];

    const record = {
      page_key: storageKey,
      page_name: def.page_name,
      route_path: routePath,
      draft_seo: seoObj,
      published_seo: seoObj,
      draft_blocks: existing?.draft_blocks || {},
      published_blocks: existing?.published_blocks || {},
      status: 'published',
      has_unpublished_changes: false,
      published_at: existing?.published_at || now,
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    await this._persistSeoRecord(storageKey, record);

    return {
      page_key: def.page_key,
      page_type: pageType,
      service_slug: serviceSlug,
      page_name: def.page_name,
      default_slug: def.default_slug,
      default_route: def.default_route,
      url_slug: finalSlug,
      route_path: routePath,
      ...seoObj,
      updated_at: now,
    };
  },
};

export default storageService;
