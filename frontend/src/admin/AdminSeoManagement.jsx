import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import AdminLayout from './AdminLayout';
import {
  adminGetSeoPages,
  adminCreateSeoPage,
  adminSaveSeoDraft,
  adminPublishSeoPage,
  adminDiscardSeoDraft,
  adminDeleteSeoPage,
  adminGetSeoMedia,
  adminUploadSeoMedia,
  adminGetPageSeo,
  adminSavePageSeo,
} from '../api/client';
import { evaluateSeoScore, formatBytes } from '../utils/seoScore';
import { getAssetUrl } from '../utils/assets';
import { usePageSeoContext } from '../context/PageSeoContext';

const TOC_SECTIONS = [
  { id: 'sec-seo-settings', num: '1', label: 'SEO Page Settings' },
  { id: 'sec-hero', num: '2', label: 'Hero Section' },
  { id: 'sec-cta-1', num: '3', label: 'CTA Editor #1' },
  { id: 'sec-cta-2', num: '4', label: 'CTA Editor #2' },
  { id: 'sec-cta-3', num: '5', label: 'CTA Editor #3' },
  { id: 'sec-certifications', num: '6', label: 'Certifications' },
  { id: 'sec-testimonials', num: '7', label: 'Testimonials' },
  { id: 'sec-faqs', num: '8', label: 'FAQs' },
];

const DEFAULT_SECTION_ORDER = [
  'hero',
  'cta_1',
  'cta_2',
  'cta_3',
  'certifications',
  'testimonials',
  'faqs',
];

const SECTION_ORDER_LABELS = {
  hero: 'Hero Section',
  cta_1: 'CTA #1',
  cta_2: 'CTA #2',
  cta_3: 'CTA #3',
  certifications: 'Certifications',
  testimonials: 'Testimonials',
  faqs: 'FAQs',
};

const emptyCta = (idx) => ({
  id: `cta_${idx}`,
  label: `CTA Section #${idx}`,
  enabled: idx === 1,
  heading: '',
  supporting_text: '',
  button_label: 'Get Started',
  button_url: '/contact',
  image_url: '',
  image_meta: null,
  image_position: idx % 2 === 0 ? 'left' : 'right',
  layout: idx % 2 === 0 ? 'split-left' : 'split-right',
  text_align: 'left',
  bg_color: '#0e1030',
  text_color: '#f5f3ff',
});

const emptyContent = () => ({
  track: 'cyber',
  section_order: [...DEFAULT_SECTION_ORDER],
  hero: {
    badge: 'CYBER KOVAI',
    heading: '',
    subheading: '',
    button_label: 'Request Consultation',
    button_url: '/contact',
    image_url: '',
    image_meta: null,
    layout: 'split-right',
    text_align: 'left',
  },
  ctas: [emptyCta(1), emptyCta(2), emptyCta(3)],
  certifications: { heading: 'Accreditations & Certifications', subtitle: '', columns: 3, text_align: 'center', items: [] },
  testimonials: { heading: 'What Our Clients Say', subtitle: '', layout: 'grid-3', items: [] },
  faqs: { heading: 'Frequently Asked Questions', subtitle: '', layout: 'accordion', items: [] },
});

function KeywordChipsInput({ keywords = [], onChange, placeholder = 'Add keyword and press Enter' }) {
  const [input, setInput] = useState('');

  const addKeywords = (raw) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const next = [...keywords];
    parts.forEach((p) => {
      if (!next.some((k) => k.toLowerCase() === p.toLowerCase())) next.push(p);
    });
    onChange(next);
    setInput('');
  };

  return (
    <div className="seo-chips-wrap">
      <div className="seo-chips-list">
        {keywords.map((kw, idx) => (
          <span key={`${kw}-${idx}`} className="seo-chip">
            <span>{kw}</span>
            <button
              type="button"
              className="seo-chip-remove"
              onClick={() => onChange(keywords.filter((_, i) => i !== idx))}
              aria-label={`Remove ${kw}`}
            >
              ×
            </button>
          </span>
        ))}
        <input
          type="text"
          className="seo-chip-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addKeywords(input);
            }
          }}
          placeholder={placeholder}
        />
        {input.trim() && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => addKeywords(input)}>
            Add
          </button>
        )}
      </div>
    </div>
  );
}

function MediaUploadBox({ label, imageUrl, imageMeta, pageKey, onUploaded, onRemoved, onError }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');

  const openLibrary = async () => {
    setLibraryOpen(true);
    setLibraryLoading(true);
    try {
      const items = await adminGetSeoMedia();
      setLibraryItems(Array.isArray(items) ? items : []);
    } catch (err) {
      onError(err?.response?.data?.message || 'Failed to load uploaded images.');
    } finally {
      setLibraryLoading(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onError('Only JPG, PNG, and WebP images are supported.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('pageKey', pageKey || 'seo');
      const res = await adminUploadSeoMedia(formData);
      if (res?.success && res?.url) {
        onUploaded(res.url, res.data || {
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        });
      } else {
        onError(res?.message || 'Image upload failed.');
      }
    } catch (err) {
      onError(err?.response?.data?.message || err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const filteredLibrary = libraryItems.filter((item) => {
    if (!librarySearch.trim()) return true;
    const q = librarySearch.trim().toLowerCase();
    return (
      (item.originalName || '').toLowerCase().includes(q)
      || (item.filename || '').toLowerCase().includes(q)
      || (item.url || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="seo-media-box">
      {label && <label className="form-label">{label}</label>}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {imageUrl ? (
        <div className="seo-media-preview-card">
          <img
            src={getAssetUrl(imageUrl)}
            alt={imageMeta?.originalName || 'Uploaded image'}
            className="seo-media-thumb"
          />
          <div className="seo-media-info">
            <div className="seo-media-name" title={imageMeta?.originalName || imageUrl}>
              {imageMeta?.originalName || imageUrl.split('/').pop()}
            </div>
            <div className="seo-media-meta-line">
              {imageMeta?.mimeType ? <span>{imageMeta.mimeType.replace('image/', '').toUpperCase()}</span> : null}
              {imageMeta?.sizeBytes ? <span>• {formatBytes(imageMeta.sizeBytes)}</span> : null}
            </div>
            <div className="seo-media-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? 'Uploading...' : 'Replace'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={openLibrary}
                disabled={uploading}
              >
                🖼️ Reuse Uploaded
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={onRemoved}
                disabled={uploading}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="seo-media-empty-actions">
          <button
            type="button"
            className="seo-media-dropzone"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            <span>{uploading ? '⏳ Uploading image...' : '📷 Upload Image (JPG, PNG, WebP)'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm seo-reuse-btn"
            onClick={openLibrary}
            disabled={uploading}
          >
            🖼️ Reuse Uploaded Image
          </button>
        </div>
      )}

      {libraryOpen && typeof document !== 'undefined' && createPortal(
        <div className="seo-modal-backdrop" onClick={() => setLibraryOpen(false)}>
          <div className="seo-preview-modal seo-library-modal" onClick={(e) => e.stopPropagation()}>
            <div className="seo-modal-header">
              <div>
                <h3>Reuse Uploaded Images</h3>
                <span className="seo-muted-text">Select a previously uploaded image to reuse here</span>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLibraryOpen(false)}>
                Close
              </button>
            </div>
            <div className="seo-library-search-bar">
              <input
                type="text"
                className="form-control"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search by filename..."
              />
            </div>
            <div className="seo-library-body">
              {libraryLoading ? (
                <p className="seo-muted-text" style={{ textAlign: 'center', padding: '2rem' }}>
                  Loading uploaded images...
                </p>
              ) : filteredLibrary.length === 0 ? (
                <p className="seo-muted-text" style={{ textAlign: 'center', padding: '2rem' }}>
                  No uploaded images found yet. Upload an image first to reuse it across sections.
                </p>
              ) : (
                <div className="seo-library-grid">
                  {filteredLibrary.map((item) => (
                    <button
                      key={item.url}
                      type="button"
                      className="seo-library-item"
                      onClick={() => {
                        onUploaded(item.url, {
                          originalName: item.originalName || item.filename,
                          mimeType: item.mimeType || '',
                          sizeBytes: item.sizeBytes || 0,
                        });
                        setLibraryOpen(false);
                      }}
                    >
                      <img src={getAssetUrl(item.url)} alt={item.originalName || item.filename} />
                      <div className="seo-library-item-meta">
                        <span className="seo-library-item-name" title={item.originalName || item.filename}>
                          {item.originalName || item.filename}
                        </span>
                        {item.sizeBytes ? (
                          <span className="seo-library-item-size">{formatBytes(item.sizeBytes)}</span>
                        ) : null}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default function AdminSeoManagement() {
  const { refreshPageSeo } = usePageSeoContext();
  const [pages, setPages] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [pageName, setPageName] = useState('');
  const [seoForm, setSeoForm] = useState({});
  const [content, setContent] = useState(emptyContent);
  const [activeToc, setActiveToc] = useState('sec-seo-settings');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [hasLocalUnsaved, setHasLocalUnsaved] = useState(false);
  const [flash, setFlash] = useState(null);
  const [serpMode, setSerpMode] = useState('desktop');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newPageName, setNewPageName] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [newPageTrack, setNewPageTrack] = useState('cyber');
  const [creating, setCreating] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [pagesTableOpen, setPagesTableOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('seo-pages');
  const [builtinPages, setBuiltinPages] = useState([]);
  const [builtinLoading, setBuiltinLoading] = useState(false);
  const [selectedBuiltinKey, setSelectedBuiltinKey] = useState('portal');
  const [builtinForm, setBuiltinForm] = useState({
    url_slug: '',
    seo_title: '',
    meta_description: '',
    canonical_url: '',
  });
  const [savingBuiltin, setSavingBuiltin] = useState(false);
  const [builtinFilter, setBuiltinFilter] = useState('all');
  const [builtinSearch, setBuiltinSearch] = useState('');

  const loadBuiltinPages = async (preferKey = selectedBuiltinKey) => {
    setBuiltinLoading(true);
    try {
      const list = await adminGetPageSeo();
      const items = Array.isArray(list) ? list : [];
      setBuiltinPages(items);
      const target = items.find((p) => p.page_key === preferKey) || items[0];
      if (target) {
        setSelectedBuiltinKey(target.page_key);
        setBuiltinForm({
          url_slug: target.url_slug || '',
          seo_title: target.seo_title || '',
          meta_description: target.meta_description || '',
          canonical_url: target.canonical_url || '',
        });
      }
    } catch (err) {
      showFlash('error', err?.response?.data?.message || 'Failed to load non-SEO page settings.');
    } finally {
      setBuiltinLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'builtin-pages' && builtinPages.length === 0) {
      loadBuiltinPages();
    }
  }, [activeTab]);

  const handleSelectBuiltinPage = (key) => {
    setSelectedBuiltinKey(key);
    const target = builtinPages.find((p) => p.page_key === key);
    if (target) {
      setBuiltinForm({
        url_slug: target.url_slug || '',
        seo_title: target.seo_title || '',
        meta_description: target.meta_description || '',
        canonical_url: target.canonical_url || '',
      });
    }
  };

  const handleSaveBuiltinPage = async (e) => {
    e.preventDefault();
    if (!selectedBuiltinKey) return;
    setSavingBuiltin(true);
    try {
      const res = await adminSavePageSeo(selectedBuiltinKey, builtinForm);
      const updated = res?.data;
      if (updated) {
        setBuiltinPages((prev) =>
          prev.map((p) => (p.page_key === updated.page_key ? updated : p)),
        );
        setBuiltinForm({
          url_slug: updated.url_slug || '',
          seo_title: updated.seo_title || '',
          meta_description: updated.meta_description || '',
          canonical_url: updated.canonical_url || '',
        });
      }
      await refreshPageSeo();
      showFlash('success', 'Non-SEO page metadata saved.');
    } catch (err) {
      showFlash('error', err?.response?.data?.message || 'Failed to save page metadata.');
    } finally {
      setSavingBuiltin(false);
    }
  };

  const showFlash = (type, message) => {
    setFlash({ type, message });
    setTimeout(() => {
      setFlash((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  const applyRecordToEditor = (rec) => {
    if (!rec) {
      setSelectedKey('');
      setPageName('');
      setSeoForm({});
      setContent(emptyContent());
      setHasLocalUnsaved(false);
      return;
    }
    setSelectedKey(rec.page_key);
    setPageName(rec.page_name || '');
    setSeoForm(JSON.parse(JSON.stringify(rec.draft_seo || rec.published_seo || {})));
    const raw = rec.draft_blocks || rec.published_blocks || emptyContent();
    const base = emptyContent();
    const ctas = [0, 1, 2].map((i) => ({ ...emptyCta(i + 1), ...(raw.ctas?.[i] || {}) }));
    setContent({
      track: raw.track === 'forensics' ? 'forensics' : 'cyber',
      section_order: Array.isArray(raw.section_order) && raw.section_order.length > 0
        ? raw.section_order
        : [...DEFAULT_SECTION_ORDER],
      hero: { ...base.hero, ...(raw.hero || {}) },
      ctas,
      certifications: { ...base.certifications, ...(raw.certifications || {}), items: raw.certifications?.items || [] },
      testimonials: { ...base.testimonials, ...(raw.testimonials || {}), items: raw.testimonials?.items || [] },
      faqs: { ...base.faqs, ...(raw.faqs || {}), items: raw.faqs?.items || [] },
    });
    setHasLocalUnsaved(false);
  };

  const loadPages = async (preferKey = selectedKey) => {
    setLoading(true);
    try {
      const list = await adminGetSeoPages();
      const arr = Array.isArray(list) ? list : [];
      setPages(arr);
      if (arr.length > 0) {
        const found = arr.find((p) => p.page_key === preferKey) || arr[0];
        applyRecordToEditor(found);
      } else {
        applyRecordToEditor(null);
      }
    } catch (err) {
      showFlash('error', err?.response?.data?.message || 'Failed to load SEO pages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages();
  }, []);

  const currentPage = useMemo(
    () => pages.find((p) => p.page_key === selectedKey) || null,
    [pages, selectedKey]
  );

  const handleSelectPage = (key) => {
    if (key === selectedKey) return;
    const found = pages.find((p) => p.page_key === key);
    if (!found) return;
    if (hasLocalUnsaved) {
      setConfirmDialog({
        title: 'Unsaved Changes',
        message: 'You have unsaved edits on this page. Switch without saving?',
        confirmLabel: 'Switch Page',
        variant: 'danger',
        onConfirm: () => {
          setConfirmDialog(null);
          applyRecordToEditor(found);
        },
      });
    } else {
      applyRecordToEditor(found);
    }
  };

  const handleCreatePage = async (e) => {
    e.preventDefault();
    if (!newPageName.trim()) return;
    setCreating(true);
    try {
      const res = await adminCreateSeoPage({
        page_name: newPageName.trim(),
        url_slug: newPageSlug.trim() || undefined,
        track: newPageTrack,
      });
      if (res?.success && res?.data) {
        setCreateModalOpen(false);
        setNewPageName('');
        setNewPageSlug('');
        setNewPageTrack('cyber');
        await loadPages(res.data.page_key);
        showFlash('success', `SEO page "${res.data.page_name}" created.`);
      }
    } catch (err) {
      showFlash('error', err?.response?.data?.message || 'Failed to create SEO page.');
    } finally {
      setCreating(false);
    }
  };

  const updateSeo = (field, val) => {
    setSeoForm((prev) => ({ ...prev, [field]: val }));
    setHasLocalUnsaved(true);
  };

  const updateHero = (field, val) => {
    setContent((prev) => ({ ...prev, hero: { ...prev.hero, [field]: val } }));
    setHasLocalUnsaved(true);
  };

  const updateCta = (idx, patch) => {
    setContent((prev) => {
      const next = [...prev.ctas];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, ctas: next };
    });
    setHasLocalUnsaved(true);
  };

  const updateGroup = (groupKey, patch) => {
    setContent((prev) => ({
      ...prev,
      [groupKey]: { ...prev[groupKey], ...patch },
    }));
    setHasLocalUnsaved(true);
  };

  const moveSectionOrder = (idx, dir) => {
    const order = Array.isArray(content.section_order) ? [...content.section_order] : [...DEFAULT_SECTION_ORDER];
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    const [moved] = order.splice(idx, 1);
    order.splice(target, 0, moved);
    setContent((prev) => ({ ...prev, section_order: order }));
    setHasLocalUnsaved(true);
  };

  const handleEditFromTable = (key) => {
    handleSelectPage(key);
    setTimeout(() => {
      const el = document.getElementById('seo-editor-shell');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSaveDraft = async () => {
    if (!selectedKey) return;
    setSaving(true);
    try {
      const res = await adminSaveSeoDraft(selectedKey, {
        page_name: pageName,
        draft_seo: seoForm,
        draft_blocks: content,
      });
      if (res?.success && res?.data) {
        setPages((prev) => prev.map((p) => (p.page_key === selectedKey ? res.data : p)));
        setHasLocalUnsaved(false);
        showFlash('success', 'Draft saved.');
      }
    } catch (err) {
      showFlash('error', err?.response?.data?.message || 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const requestPublish = () => {
    if (!selectedKey) return;
    setConfirmDialog({
      title: 'Publish SEO Page',
      message: `Publish "${pageName || selectedKey}" live at /${selectedKey}?`,
      confirmLabel: 'Publish Live',
      variant: 'primary',
      onConfirm: async () => {
        setConfirmDialog(null);
        setPublishing(true);
        try {
          const res = await adminPublishSeoPage(selectedKey, {
            page_name: pageName,
            draft_seo: seoForm,
            draft_blocks: content,
          });
          if (res?.success && res?.data) {
            setPages((prev) => prev.map((p) => (p.page_key === selectedKey ? res.data : p)));
            setHasLocalUnsaved(false);
            showFlash('success', `Published live at /${selectedKey}`);
          }
        } catch (err) {
          showFlash('error', err?.response?.data?.message || 'Failed to publish page.');
        } finally {
          setPublishing(false);
        }
      },
    });
  };

  const requestDeletePage = (targetKey = selectedKey, targetName = pageName) => {
    const keyToDelete = typeof targetKey === 'string' && targetKey ? targetKey : selectedKey;
    const nameToDelete = typeof targetName === 'string' && targetName ? targetName : keyToDelete;
    if (!keyToDelete) return;
    setConfirmDialog({
      title: 'Delete SEO Page',
      message: `Permanently delete "${nameToDelete}"? This cannot be undone.`,
      confirmLabel: 'Delete Page',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          await adminDeleteSeoPage(keyToDelete);
          showFlash('success', 'SEO page deleted.');
          await loadPages(keyToDelete === selectedKey ? '' : selectedKey);
        } catch (err) {
          showFlash('error', err?.response?.data?.message || 'Failed to delete SEO page.');
        }
      },
    });
  };

  const handleDiscardDraft = async () => {
    if (!selectedKey) return;
    try {
      const res = await adminDiscardSeoDraft(selectedKey);
      if (res?.success && res?.data) {
        setPages((prev) => prev.map((p) => (p.page_key === selectedKey ? res.data : p)));
        applyRecordToEditor(res.data);
        showFlash('success', 'Draft reverted to published version.');
      }
    } catch (err) {
      showFlash('error', err?.response?.data?.message || 'Failed to discard draft.');
    }
  };

  const scrollToSection = (id) => {
    setActiveToc(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const seoAudit = useMemo(
    () => evaluateSeoScore(seoForm, [{ heading: content.hero.heading }, ...content.ctas]),
    [seoForm, content]
  );

  const titleLen = (seoForm.seo_title || '').length;
  const descLen = (seoForm.meta_description || '').length;
  const hasUnpublished = hasLocalUnsaved || Boolean(currentPage?.has_unpublished_changes);
  const scoreColor = seoAudit.score >= 80 ? '#00e676' : seoAudit.score >= 55 ? '#ffab00' : '#ff3366';

  return (
    <AdminLayout pageTitle="SEO Pages">
      {/* Top Header */}
      <div className="page-header-bar seo-header-bar">
        <div>
          <h1 className="page-title">SEO Page Creator</h1>
          <p className="page-subtitle">
            Create and publish dedicated SEO landing pages with Hero, 3 CTAs, Certifications, Testimonials &amp; FAQs.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateModalOpen(true)}>
          + Create SEO Page
        </button>
      </div>

      {/* Mode Switcher Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '0.65rem',
          marginBottom: '1.25rem',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'seo-pages' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('seo-pages')}
        >
          SEO Landing Pages
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'builtin-pages' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('builtin-pages')}
        >
          Non-SEO Pages (Slug, Meta &amp; Canonical)
        </button>
      </div>

      {activeTab === 'builtin-pages' ? (
        <>
          {flash && (
            <div className={`flash-alert ${flash.type}`}>
              <span>
                <strong>{flash.type === 'success' ? '✓ Success:' : '⚠ Error:'}</strong> {flash.message}
              </span>
              <button type="button" className="flash-close-btn" onClick={() => setFlash(null)}>
                &times;
              </button>
            </div>
          )}

          <div className="admin-card" style={{ padding: '1.5rem' }}>
            <div style={{ marginBottom: '1.25rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
              <div>
                <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.15rem' }}>
                  Non-SEO &amp; Service Pages Metadata
                </h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Edit the URL slug, meta description, and canonical tag for built-in and service pages.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  className="form-control"
                  style={{ width: 'auto', minWidth: '170px' }}
                  value={builtinFilter}
                  onChange={(e) => setBuiltinFilter(e.target.value)}
                >
                  <option value="all">All Pages ({builtinPages.length})</option>
                  <option value="standard">Standard Pages</option>
                  <option value="cyber-service">Cyber Services</option>
                  <option value="investigation-service">Investigation Services</option>
                </select>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '210px' }}
                  placeholder="Search page or slug..."
                  value={builtinSearch}
                  onChange={(e) => setBuiltinSearch(e.target.value)}
                />
              </div>
            </div>

            {builtinLoading ? (
              <p style={{ color: 'var(--text-secondary)' }}>Loading pages...</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 310px) 1fr', gap: '1.5rem', alignItems: 'start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '540px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                  {builtinPages
                    .filter((p) => builtinFilter === 'all' || p.page_type === builtinFilter)
                    .filter((p) => {
                      const q = builtinSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        String(p.page_name || '').toLowerCase().includes(q) ||
                        String(p.route_path || '').toLowerCase().includes(q)
                      );
                    })
                    .map((p) => {
                      const active = p.page_key === selectedBuiltinKey;
                      const typeLabel =
                        p.page_type === 'cyber-service'
                          ? 'Cyber Service'
                          : p.page_type === 'investigation-service'
                            ? 'Investigation Service'
                            : 'Standard Page';
                      return (
                        <button
                          key={p.page_key}
                          type="button"
                          onClick={() => handleSelectBuiltinPage(p.page_key)}
                          style={{
                            textAlign: 'left',
                            padding: '0.7rem 0.9rem',
                            borderRadius: '10px',
                            border: active
                              ? '1px solid rgba(158, 62, 255, 0.7)'
                              : '1px solid rgba(255, 255, 255, 0.08)',
                            background: active
                              ? 'rgba(158, 62, 255, 0.16)'
                              : 'rgba(255, 255, 255, 0.02)',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{p.page_name}</span>
                            <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '999px', background: 'rgba(167, 139, 250, 0.16)', color: '#c4b5fd', whiteSpace: 'nowrap' }}>
                              {typeLabel}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.76rem', color: '#a78bfa', marginTop: '0.2rem', wordBreak: 'break-all' }}>
                            {p.route_path}
                          </div>
                        </button>
                      );
                    })}
                </div>

                {(() => {
                  const selectedPage = builtinPages.find((p) => p.page_key === selectedBuiltinKey);
                  if (!selectedPage) return null;
                  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://cyberkovai.com';
                  const previewSlug = String(builtinForm.url_slug || '').replace(/^\/+|\/+$/g, '');
                  const previewPath = previewSlug ? `/${previewSlug}` : selectedPage.default_route;

                  return (
                    <form onSubmit={handleSaveBuiltinPage} style={{ display: 'grid', gap: '1rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">URL Slug</label>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <input
                            type="text"
                            className="form-control"
                            value={builtinForm.url_slug}
                            placeholder={selectedPage.default_slug || '(root /)'}
                            onChange={(e) =>
                              setBuiltinForm((prev) => ({ ...prev, url_slug: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ whiteSpace: 'nowrap' }}
                            onClick={() =>
                              setBuiltinForm((prev) => ({
                                ...prev,
                                url_slug: selectedPage.default_slug || '',
                              }))
                            }
                          >
                            Reset Default
                          </button>
                        </div>
                        <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '0.35rem' }}>
                          Live URL: <strong style={{ color: '#c4b5fd' }}>{origin}{previewPath}</strong> (default route{' '}
                          <code>{selectedPage.default_route}</code> also remains active)
                        </small>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">SEO Title (optional)</label>
                        <input
                          type="text"
                          className="form-control"
                          value={builtinForm.seo_title}
                          placeholder={selectedPage.page_name}
                          onChange={(e) =>
                            setBuiltinForm((prev) => ({ ...prev, seo_title: e.target.value }))
                          }
                        />
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">
                          Meta Description{' '}
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>
                            ({(builtinForm.meta_description || '').length} chars)
                          </span>
                        </label>
                        <textarea
                          className="form-control"
                          rows={3}
                          value={builtinForm.meta_description}
                          placeholder="Enter meta description (recommended 120–160 characters)"
                          onChange={(e) =>
                            setBuiltinForm((prev) => ({ ...prev, meta_description: e.target.value }))
                          }
                        />
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Canonical Tag URL</label>
                        <input
                          type="url"
                          className="form-control"
                          value={builtinForm.canonical_url}
                          placeholder={`${origin}${previewPath}`}
                          onChange={(e) =>
                            setBuiltinForm((prev) => ({ ...prev, canonical_url: e.target.value }))
                          }
                        />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                        <button type="submit" className="btn btn-primary" disabled={savingBuiltin}>
                          {savingBuiltin ? 'Saving...' : 'Save Page Metadata'}
                        </button>
                      </div>
                    </form>
                  );
                })()}
              </div>
            )}
          </div>
        </>
      ) : (
        <>

      {/* Active Page Action Bar */}
      {currentPage && (
        <div className="admin-card seo-action-bar">
          <div className="seo-action-bar-left">
            <select
              className="form-control seo-page-select"
              value={selectedKey}
              onChange={(e) => handleSelectPage(e.target.value)}
            >
              {pages.map((p) => (
                <option key={p.page_key} value={p.page_key}>
                  {p.page_name} (/{p.page_key})
                </option>
              ))}
            </select>

            {hasUnpublished ? (
              <span className="seo-status-pill unsaved">
                ● {hasLocalUnsaved ? 'Unsaved Changes' : 'Draft'}
              </span>
            ) : (
              <span className="seo-status-pill published">✓ Published</span>
            )}
          </div>

          <div className="seo-action-bar-right">
            {currentPage.status === 'published' && currentPage.has_unpublished_changes && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleDiscardDraft}>
                Discard Draft
              </button>
            )}
            <a
              href={`/${selectedKey}?seo_preview=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              👁️ Preview
            </a>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSaveDraft}
              disabled={saving || publishing}
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={requestPublish}
              disabled={saving || publishing}
            >
              {publishing ? 'Publishing...' : 'Publish Page'}
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => requestDeletePage()}>
              Delete
            </button>
          </div>
        </div>
      )}

      {flash && (
        <div className={`flash-alert ${flash.type}`}>
          <span>
            <strong>{flash.type === 'success' ? '✓ Success:' : '⚠ Error:'}</strong> {flash.message}
          </span>
          <button type="button" className="flash-close-btn" onClick={() => setFlash(null)}>
            &times;
          </button>
        </div>
      )}

      {/* ================= ALL CREATED PAGES TABLE ================= */}
      {!loading && pages.length > 0 && (
        <div className="admin-card seo-pages-table-card">
          <div
            className="seo-pages-table-header"
            onClick={() => setPagesTableOpen((prev) => !prev)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setPagesTableOpen((prev) => !prev);
              }
            }}
          >
            <div className="seo-pages-table-title-wrap">
              <div className="seo-pages-table-icon">📄</div>
              <div>
                <h2 className="seo-pages-table-title">All Created Pages ({pages.length})</h2>
                <p className="seo-pages-table-subtitle">View, edit, preview, or delete any page</p>
              </div>
            </div>
            <span className="seo-pages-table-toggle">
              {pagesTableOpen ? 'Click to collapse ▲' : 'Click to expand ▼'}
            </span>
          </div>

          {pagesTableOpen && (
            <div className="seo-pages-table-scroll">
              <table className="seo-pages-table">
                <thead>
                  <tr>
                    <th style={{ width: '48px' }}>#</th>
                    <th>Page Name</th>
                    <th>Slug / URL</th>
                    <th>SEO Title</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pages.map((p, idx) => {
                    const isEditing = p.page_key === selectedKey;
                    const isPublished = p.status === 'published';
                    const seoTitle = p.draft_seo?.seo_title || p.published_seo?.seo_title || p.page_name;
                    return (
                      <tr key={p.page_key} className={isEditing ? 'is-editing' : ''}>
                        <td className="seo-table-idx">{idx + 1}</td>
                        <td>
                          <div className="seo-table-name-cell">
                            <strong>{p.page_name}</strong>
                            {isEditing && <span className="seo-editing-badge">Editing</span>}
                          </div>
                        </td>
                        <td>
                          <code className="seo-slug-code">/{p.page_key}</code>
                        </td>
                        <td className="seo-table-title-cell" title={seoTitle}>
                          {seoTitle}
                        </td>
                        <td>
                          <span className={`seo-table-status ${isPublished ? 'active' : 'draft'}`}>
                            {isPublished ? 'Active' : 'Draft'}
                          </span>
                        </td>
                        <td>
                          <div className="seo-table-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleEditFromTable(p.page_key)}
                            >
                              Edit
                            </button>
                            <a
                              href={`/${p.page_key}${isPublished ? '' : '?seo_preview=1'}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary btn-sm"
                            >
                              View ↗
                            </a>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => requestDeletePage(p.page_key, p.page_name)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="admin-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Loading SEO pages...
        </div>
      ) : !currentPage ? (
        <div className="admin-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
          <h2 style={{ marginBottom: '0.6rem' }}>No SEO Pages Created Yet</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            Create your first SEO landing page with Hero image, 3 CTA sections, Certifications, Testimonials, and FAQs.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setCreateModalOpen(true)}>
            + Create First SEO Page
          </button>
        </div>
      ) : (
        /* ================= REFERENCE DOCUMENT-STYLE 2-COLUMN FORM ================= */
        <div id="seo-editor-shell" className="seo-doc-shell">
          {/* Centered Document Header */}
          <div className="seo-doc-hero-header">
            <div className="seo-doc-badge">SEO LANDING PAGE FORM</div>
            <h2 className="seo-doc-title">{pageName || currentPage.page_name}</h2>
            <p className="seo-doc-subtitle">
              Public Route: <code>/{selectedKey}</code> • Status:{' '}
              <strong>{currentPage.status === 'published' ? 'Published' : 'Draft'}</strong>
            </p>
          </div>

          <div className="seo-doc-grid">
            {/* LEFT STICKY SIDEBAR TOC */}
            <aside className="seo-doc-toc">
              <nav className="admin-card seo-doc-toc-card">
                {TOC_SECTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`seo-toc-link ${activeToc === item.id ? 'active' : ''}`}
                    onClick={() => scrollToSection(item.id)}
                  >
                    <span className="seo-toc-num">{item.num}.</span>
                    <span>{item.label}</span>
                  </button>
                ))}

                <div className="seo-toc-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%' }}
                    onClick={handleSaveDraft}
                    disabled={saving || publishing}
                  >
                    {saving ? 'Saving...' : '💾 Save Draft'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={requestPublish}
                    disabled={saving || publishing}
                  >
                    {publishing ? 'Publishing...' : '🚀 Publish Page'}
                  </button>
                </div>
              </nav>

              {/* Section Display Order Customizer */}
              <div className="admin-card seo-order-card">
                <div className="seo-order-title">Page Section Order</div>
                <div className="seo-order-list">
                  {(content.section_order || DEFAULT_SECTION_ORDER).map((secKey, idx, arr) => (
                    <div key={secKey} className="seo-order-item">
                      <span>{idx + 1}. {SECTION_ORDER_LABELS[secKey] || secKey}</span>
                      <div className="seo-order-btns">
                        <button
                          type="button"
                          onClick={() => moveSectionOrder(idx, -1)}
                          disabled={idx === 0}
                          title="Move up"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSectionOrder(idx, 1)}
                          disabled={idx === arr.length - 1}
                          title="Move down"
                        >
                          ↓
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            {/* RIGHT MAIN NUMBERED FORM CARD */}
            <div className="admin-card seo-doc-main-card">
              {/* -------- 1. SEO PAGE SETTINGS -------- */}
              <section id="sec-seo-settings" className="seo-doc-section">
                <div className="seo-doc-sec-head">
                  <span className="seo-doc-bar" />
                  <h3>1. SEO Page Settings</h3>
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Page Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={pageName}
                      onChange={(e) => {
                        setPageName(e.target.value);
                        setHasLocalUnsaved(true);
                      }}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">URL Slug</label>
                    <input
                      type="text"
                      className="form-control"
                      value={seoForm.url_slug || selectedKey}
                      onChange={(e) => updateSeo('url_slug', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Navbar &amp; Service Track</label>
                  <div className="seo-segmented">
                    <button
                      type="button"
                      className={content.track !== 'forensics' ? 'active' : ''}
                      onClick={() => {
                        setContent((prev) => ({ ...prev, track: 'cyber' }));
                        setHasLocalUnsaved(true);
                      }}
                    >
                      🛡️ Cyber Security (Cyber Home &amp; Services)
                    </button>
                    <button
                      type="button"
                      className={content.track === 'forensics' ? 'active' : ''}
                      onClick={() => {
                        setContent((prev) => ({ ...prev, track: 'forensics' }));
                        setHasLocalUnsaved(true);
                      }}
                    >
                      🔍 Investigation / Forensics (Investigation Home &amp; Services)
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <div className="seo-label-row">
                    <label className="form-label">SEO Title</label>
                    <span className={`seo-char-counter ${titleLen > 60 ? 'over' : titleLen >= 30 ? 'good' : ''}`}>
                      {titleLen} / 60 chars
                    </span>
                  </div>
                  <input
                    type="text"
                    className="form-control"
                    value={seoForm.seo_title || ''}
                    onChange={(e) => updateSeo('seo_title', e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <div className="seo-label-row">
                    <label className="form-label">Meta Description</label>
                    <span className={`seo-char-counter ${descLen > 160 ? 'over' : descLen >= 110 ? 'good' : ''}`}>
                      {descLen} / 160 chars
                    </span>
                  </div>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={seoForm.meta_description || ''}
                    onChange={(e) => updateSeo('meta_description', e.target.value)}
                  />
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Focus Keyword</label>
                    <input
                      type="text"
                      className="form-control"
                      value={seoForm.focus_keyword || ''}
                      onChange={(e) => updateSeo('focus_keyword', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Canonical URL</label>
                    <input
                      type="url"
                      className="form-control"
                      value={seoForm.canonical_url || ''}
                      onChange={(e) => updateSeo('canonical_url', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">SEO Keywords</label>
                  <KeywordChipsInput
                    keywords={Array.isArray(seoForm.seo_keywords) ? seoForm.seo_keywords : []}
                    onChange={(next) => updateSeo('seo_keywords', next)}
                  />
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Open Graph Title</label>
                    <input
                      type="text"
                      className="form-control"
                      value={seoForm.og_title || ''}
                      onChange={(e) => updateSeo('og_title', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Open Graph Description</label>
                    <input
                      type="text"
                      className="form-control"
                      value={seoForm.og_description || ''}
                      onChange={(e) => updateSeo('og_description', e.target.value)}
                    />
                  </div>
                </div>

                <MediaUploadBox
                  label="Social Sharing Image (OG Image)"
                  imageUrl={seoForm.og_image || ''}
                  imageMeta={seoForm.og_image_meta || null}
                  pageKey={selectedKey}
                  onUploaded={(url, meta) => {
                    updateSeo('og_image', url);
                    updateSeo('og_image_meta', meta);
                  }}
                  onRemoved={() => {
                    updateSeo('og_image', '');
                    updateSeo('og_image_meta', null);
                  }}
                  onError={(msg) => showFlash('error', msg)}
                />

                {/* Inline SEO Score + SERP Preview */}
                <div className="seo-doc-serp-row">
                  <div className="seo-doc-score-box">
                    <div className="seo-score-header">
                      <strong>SEO Score</strong>
                      <span style={{ color: scoreColor, fontWeight: 700 }}>{seoAudit.score}/100</span>
                    </div>
                    <div className="seo-score-bar-track">
                      <div className="seo-score-bar-fill" style={{ width: `${seoAudit.score}%`, backgroundColor: scoreColor }} />
                    </div>
                  </div>
                  <div className="seo-serp-box-wrap">
                    <div className="seo-serp-header">
                      <span className="seo-muted-text">Google Search Preview</span>
                      <div className="seo-serp-toggle">
                        <button type="button" className={serpMode === 'desktop' ? 'active' : ''} onClick={() => setSerpMode('desktop')}>Desktop</button>
                        <button type="button" className={serpMode === 'mobile' ? 'active' : ''} onClick={() => setSerpMode('mobile')}>Mobile</button>
                      </div>
                    </div>
                    <div className={`seo-serp-box ${serpMode}`}>
                      <div className="serp-url">https://cyberkovai.com › {seoForm.url_slug || selectedKey}</div>
                      <div className="serp-title">{seoForm.seo_title || pageName}</div>
                      <div className="serp-desc">{seoForm.meta_description || 'Meta description preview...'}</div>
                    </div>
                  </div>
                </div>
              </section>

              {/* -------- 2. HERO SECTION WITH IMAGE UPLOAD -------- */}
              <section id="sec-hero" className="seo-doc-section">
                <div className="seo-doc-sec-head">
                  <span className="seo-doc-bar" />
                  <h3>2. Hero Section</h3>
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Hero Badge / Eyebrow</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.hero.badge || ''}
                      onChange={(e) => updateHero('badge', e.target.value)}
                      placeholder="e.g., CYBER KOVAI"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Hero Heading</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.hero.heading || ''}
                      onChange={(e) => updateHero('heading', e.target.value)}
                      placeholder="Main Hero Headline"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Hero Subheading / Description</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={content.hero.subheading || ''}
                    onChange={(e) => updateHero('subheading', e.target.value)}
                  />
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Primary Button Label</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.hero.button_label || ''}
                      onChange={(e) => updateHero('button_label', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Primary Button URL</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.hero.button_url || ''}
                      onChange={(e) => updateHero('button_url', e.target.value)}
                    />
                  </div>
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Hero Section Layout</label>
                    <select
                      className="form-control"
                      value={content.hero.layout || 'split-right'}
                      onChange={(e) => updateHero('layout', e.target.value)}
                    >
                      <option value="split-right">Split — Image Right</option>
                      <option value="split-left">Split — Image Left</option>
                      <option value="centered">Centered Banner</option>
                      <option value="overlay">Full-Width Background Overlay</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Text Alignment</label>
                    <div className="seo-segmented">
                      <button
                        type="button"
                        className={content.hero.text_align !== 'center' ? 'active' : ''}
                        onClick={() => updateHero('text_align', 'left')}
                      >
                        Left
                      </button>
                      <button
                        type="button"
                        className={content.hero.text_align === 'center' ? 'active' : ''}
                        onClick={() => updateHero('text_align', 'center')}
                      >
                        Center
                      </button>
                    </div>
                  </div>
                </div>

                <MediaUploadBox
                  label="Hero Section Image (JPG, PNG, WebP)"
                  imageUrl={content.hero.image_url || ''}
                  imageMeta={content.hero.image_meta || null}
                  pageKey={selectedKey}
                  onUploaded={(url, meta) => {
                    updateHero('image_url', url);
                    updateHero('image_meta', meta);
                  }}
                  onRemoved={() => {
                    updateHero('image_url', '');
                    updateHero('image_meta', null);
                  }}
                  onError={(msg) => showFlash('error', msg)}
                />
              </section>

              {/* -------- 3, 4, 5. THREE DEDICATED CTA EDITORS WITH IMAGE UPLOAD -------- */}
              {content.ctas.map((cta, idx) => (
                <section key={cta.id || idx} id={`sec-cta-${idx + 1}`} className="seo-doc-section">
                  <div className="seo-doc-sec-head-row">
                    <div className="seo-doc-sec-head">
                      <span className="seo-doc-bar" />
                      <h3>{idx + 3}. CTA Editor #{idx + 1}</h3>
                    </div>
                    <label className="seo-toggle-inline">
                      <input
                        type="checkbox"
                        checked={cta.enabled !== false}
                        onChange={(e) => updateCta(idx, { enabled: e.target.checked })}
                      />
                      <span>{cta.enabled !== false ? 'Enabled on Page' : 'Hidden'}</span>
                    </label>
                  </div>

                  <div className="form-group">
                    <label className="form-label">CTA Heading</label>
                    <input
                      type="text"
                      className="form-control"
                      value={cta.heading || ''}
                      onChange={(e) => updateCta(idx, { heading: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Supporting Text</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      value={cta.supporting_text || ''}
                      onChange={(e) => updateCta(idx, { supporting_text: e.target.value })}
                    />
                  </div>

                  <div className="seo-two-col">
                    <div className="form-group">
                      <label className="form-label">Button Label</label>
                      <input
                        type="text"
                        className="form-control"
                        value={cta.button_label || ''}
                        onChange={(e) => updateCta(idx, { button_label: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Button URL</label>
                      <input
                        type="text"
                        className="form-control"
                        value={cta.button_url || ''}
                        onChange={(e) => updateCta(idx, { button_url: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="seo-three-col">
                    <div className="form-group">
                      <label className="form-label">Background Color</label>
                      <div className="seo-color-input">
                        <input
                          type="color"
                          value={cta.bg_color || '#0e1030'}
                          onChange={(e) => updateCta(idx, { bg_color: e.target.value })}
                        />
                        <input
                          type="text"
                          className="form-control"
                          value={cta.bg_color || '#0e1030'}
                          onChange={(e) => updateCta(idx, { bg_color: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Text Color</label>
                      <div className="seo-color-input">
                        <input
                          type="color"
                          value={cta.text_color || '#f5f3ff'}
                          onChange={(e) => updateCta(idx, { text_color: e.target.value })}
                        />
                        <input
                          type="text"
                          className="form-control"
                          value={cta.text_color || '#f5f3ff'}
                          onChange={(e) => updateCta(idx, { text_color: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">CTA Layout</label>
                      <select
                        className="form-control"
                        value={cta.layout || (cta.image_position === 'left' ? 'split-left' : 'split-right')}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateCta(idx, {
                            layout: val,
                            image_position: val === 'split-left' ? 'left' : 'right',
                          });
                        }}
                      >
                        <option value="split-right">Split — Image Right</option>
                        <option value="split-left">Split — Image Left</option>
                        <option value="centered">Centered Card</option>
                        <option value="banner">Full-Width Banner</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Text Alignment</label>
                    <div className="seo-segmented">
                      <button
                        type="button"
                        className={cta.text_align !== 'center' && cta.text_align !== 'right' ? 'active' : ''}
                        onClick={() => updateCta(idx, { text_align: 'left' })}
                      >
                        Left
                      </button>
                      <button
                        type="button"
                        className={cta.text_align === 'center' ? 'active' : ''}
                        onClick={() => updateCta(idx, { text_align: 'center' })}
                      >
                        Center
                      </button>
                      <button
                        type="button"
                        className={cta.text_align === 'right' ? 'active' : ''}
                        onClick={() => updateCta(idx, { text_align: 'right' })}
                      >
                        Right
                      </button>
                    </div>
                  </div>

                  <MediaUploadBox
                    label={`CTA #${idx + 1} Image (JPG, PNG, WebP)`}
                    imageUrl={cta.image_url || ''}
                    imageMeta={cta.image_meta || null}
                    pageKey={selectedKey}
                    onUploaded={(url, meta) => updateCta(idx, { image_url: url, image_meta: meta })}
                    onRemoved={() => updateCta(idx, { image_url: '', image_meta: null })}
                    onError={(msg) => showFlash('error', msg)}
                  />
                </section>
              ))}

              {/* -------- 6. CERTIFICATIONS -------- */}
              <section id="sec-certifications" className="seo-doc-section">
                <div className="seo-doc-sec-head-row">
                  <div className="seo-doc-sec-head">
                    <span className="seo-doc-bar" />
                    <h3>6. Certifications</h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      updateGroup('certifications', {
                        items: [
                          ...content.certifications.items,
                          { id: `cert_${Date.now()}`, name: '', issuer: '', image_url: '', image_meta: null },
                        ],
                      })
                    }
                  >
                    + Add Certification
                  </button>
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Section Heading</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.certifications.heading || ''}
                      onChange={(e) => updateGroup('certifications', { heading: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Section Subtitle</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.certifications.subtitle || ''}
                      onChange={(e) => updateGroup('certifications', { subtitle: e.target.value })}
                    />
                  </div>
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Grid Layout</label>
                    <select
                      className="form-control"
                      value={content.certifications.columns || 3}
                      onChange={(e) => updateGroup('certifications', { columns: Number(e.target.value) })}
                    >
                      <option value={2}>2 Columns Grid</option>
                      <option value={3}>3 Columns Grid</option>
                      <option value={4}>4 Columns Grid</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Card Alignment</label>
                    <div className="seo-segmented">
                      <button
                        type="button"
                        className={content.certifications.text_align !== 'left' ? 'active' : ''}
                        onClick={() => updateGroup('certifications', { text_align: 'center' })}
                      >
                        Center
                      </button>
                      <button
                        type="button"
                        className={content.certifications.text_align === 'left' ? 'active' : ''}
                        onClick={() => updateGroup('certifications', { text_align: 'left' })}
                      >
                        Left
                      </button>
                    </div>
                  </div>
                </div>

                {content.certifications.items.length === 0 ? (
                  <p className="seo-muted-text">No certifications added yet. Click "+ Add Certification" above.</p>
                ) : (
                  <div className="seo-repeater-list">
                    {content.certifications.items.map((item, idx) => (
                      <div key={item.id || idx} className="seo-repeater-item">
                        <div className="seo-repeater-head">
                          <strong>Certification #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              updateGroup('certifications', {
                                items: content.certifications.items.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                        <div className="seo-two-col">
                          <div className="form-group">
                            <label className="form-label">Certification Name</label>
                            <input
                              type="text"
                              className="form-control"
                              value={item.name || ''}
                              onChange={(e) => {
                                const next = [...content.certifications.items];
                                next[idx] = { ...next[idx], name: e.target.value };
                                updateGroup('certifications', { items: next });
                              }}
                              placeholder="e.g., ISO/IEC 27001"
                            />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Issuing Body / Note</label>
                            <input
                              type="text"
                              className="form-control"
                              value={item.issuer || ''}
                              onChange={(e) => {
                                const next = [...content.certifications.items];
                                next[idx] = { ...next[idx], issuer: e.target.value };
                                updateGroup('certifications', { items: next });
                              }}
                              placeholder="e.g., Information Security Management"
                            />
                          </div>
                        </div>
                        <MediaUploadBox
                          label="Certification Badge / Logo"
                          imageUrl={item.image_url || ''}
                          imageMeta={item.image_meta || null}
                          pageKey={selectedKey}
                          onUploaded={(url, meta) => {
                            const next = [...content.certifications.items];
                            next[idx] = { ...next[idx], image_url: url, image_meta: meta };
                            updateGroup('certifications', { items: next });
                          }}
                          onRemoved={() => {
                            const next = [...content.certifications.items];
                            next[idx] = { ...next[idx], image_url: '', image_meta: null };
                            updateGroup('certifications', { items: next });
                          }}
                          onError={(msg) => showFlash('error', msg)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* -------- 7. TESTIMONIALS -------- */}
              <section id="sec-testimonials" className="seo-doc-section">
                <div className="seo-doc-sec-head-row">
                  <div className="seo-doc-sec-head">
                    <span className="seo-doc-bar" />
                    <h3>7. Testimonials</h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      updateGroup('testimonials', {
                        items: [
                          ...content.testimonials.items,
                          { id: `testi_${Date.now()}`, name: '', role: '', quote: '', avatar_url: '', avatar_meta: null },
                        ],
                      })
                    }
                  >
                    + Add Testimonial
                  </button>
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Section Heading</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.testimonials.heading || ''}
                      onChange={(e) => updateGroup('testimonials', { heading: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Section Subtitle</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.testimonials.subtitle || ''}
                      onChange={(e) => updateGroup('testimonials', { subtitle: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Testimonials Layout</label>
                  <select
                    className="form-control"
                    value={content.testimonials.layout || 'grid-3'}
                    onChange={(e) => updateGroup('testimonials', { layout: e.target.value })}
                  >
                    <option value="grid-3">3-Column Grid</option>
                    <option value="grid-2">2-Column Grid</option>
                    <option value="list">Stacked List</option>
                  </select>
                </div>

                {content.testimonials.items.length === 0 ? (
                  <p className="seo-muted-text">No testimonials added yet. Click "+ Add Testimonial" above.</p>
                ) : (
                  <div className="seo-repeater-list">
                    {content.testimonials.items.map((item, idx) => (
                      <div key={item.id || idx} className="seo-repeater-item">
                        <div className="seo-repeater-head">
                          <strong>Testimonial #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              updateGroup('testimonials', {
                                items: content.testimonials.items.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                        <div className="seo-two-col">
                          <div className="form-group">
                            <label className="form-label">Client Name</label>
                            <input
                              type="text"
                              className="form-control"
                              value={item.name || ''}
                              onChange={(e) => {
                                const next = [...content.testimonials.items];
                                next[idx] = { ...next[idx], name: e.target.value };
                                updateGroup('testimonials', { items: next });
                              }}
                            />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Role / Company</label>
                            <input
                              type="text"
                              className="form-control"
                              value={item.role || ''}
                              onChange={(e) => {
                                const next = [...content.testimonials.items];
                                next[idx] = { ...next[idx], role: e.target.value };
                                updateGroup('testimonials', { items: next });
                              }}
                            />
                          </div>
                        </div>
                        <div className="form-group">
                          <label className="form-label">Quote</label>
                          <textarea
                            className="form-control"
                            rows={2}
                            value={item.quote || ''}
                            onChange={(e) => {
                              const next = [...content.testimonials.items];
                              next[idx] = { ...next[idx], quote: e.target.value };
                              updateGroup('testimonials', { items: next });
                            }}
                          />
                        </div>
                        <MediaUploadBox
                          label="Client Avatar (Optional)"
                          imageUrl={item.avatar_url || ''}
                          imageMeta={item.avatar_meta || null}
                          pageKey={selectedKey}
                          onUploaded={(url, meta) => {
                            const next = [...content.testimonials.items];
                            next[idx] = { ...next[idx], avatar_url: url, avatar_meta: meta };
                            updateGroup('testimonials', { items: next });
                          }}
                          onRemoved={() => {
                            const next = [...content.testimonials.items];
                            next[idx] = { ...next[idx], avatar_url: '', avatar_meta: null };
                            updateGroup('testimonials', { items: next });
                          }}
                          onError={(msg) => showFlash('error', msg)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* -------- 8. FAQS -------- */}
              <section id="sec-faqs" className="seo-doc-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                <div className="seo-doc-sec-head-row">
                  <div className="seo-doc-sec-head">
                    <span className="seo-doc-bar" />
                    <h3>8. FAQs</h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      updateGroup('faqs', {
                        items: [...content.faqs.items, { id: `faq_${Date.now()}`, question: '', answer: '' }],
                      })
                    }
                  >
                    + Add FAQ
                  </button>
                </div>

                <div className="seo-two-col">
                  <div className="form-group">
                    <label className="form-label">Section Heading</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.faqs.heading || ''}
                      onChange={(e) => updateGroup('faqs', { heading: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Section Subtitle</label>
                    <input
                      type="text"
                      className="form-control"
                      value={content.faqs.subtitle || ''}
                      onChange={(e) => updateGroup('faqs', { subtitle: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">FAQ Layout</label>
                  <select
                    className="form-control"
                    value={content.faqs.layout || 'accordion'}
                    onChange={(e) => updateGroup('faqs', { layout: e.target.value })}
                  >
                    <option value="accordion">Interactive Accordion (Single Column)</option>
                    <option value="grid-2">2-Column FAQ Cards</option>
                  </select>
                </div>

                {content.faqs.items.length === 0 ? (
                  <p className="seo-muted-text">No FAQs added yet. Click "+ Add FAQ" above.</p>
                ) : (
                  <div className="seo-repeater-list">
                    {content.faqs.items.map((item, idx) => (
                      <div key={item.id || idx} className="seo-repeater-item">
                        <div className="seo-repeater-head">
                          <strong>FAQ #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              updateGroup('faqs', {
                                items: content.faqs.items.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                        <div className="form-group">
                          <label className="form-label">Question</label>
                          <input
                            type="text"
                            className="form-control"
                            value={item.question || ''}
                            onChange={(e) => {
                              const next = [...content.faqs.items];
                              next[idx] = { ...next[idx], question: e.target.value };
                              updateGroup('faqs', { items: next });
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Answer</label>
                          <textarea
                            className="form-control"
                            rows={2}
                            value={item.answer || ''}
                            onChange={(e) => {
                              const next = [...content.faqs.items];
                              next[idx] = { ...next[idx], answer: e.target.value };
                              updateGroup('faqs', { items: next });
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Sticky Bottom Save & Publish Bar */}
              <div className="seo-form-footer-bar">
                <span className="seo-muted-text">
                  {hasUnpublished ? '● You have unsaved / unpublished changes' : '✓ All changes published'}
                </span>
                <div className="seo-action-bar-right">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleSaveDraft}
                    disabled={saving || publishing}
                  >
                    {saving ? 'Saving...' : '💾 Save Draft'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={requestPublish}
                    disabled={saving || publishing}
                  >
                    {publishing ? 'Publishing...' : '🚀 Publish Page'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create SEO Page Modal */}
      {createModalOpen && typeof document !== 'undefined' && createPortal(
        <div className="seo-modal-backdrop" onClick={() => setCreateModalOpen(false)}>
          <form className="seo-confirm-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCreatePage}>
            <h3>Create New SEO Page</h3>
            <p>Admin will configure Hero, 3 CTAs, Certifications, Testimonials, and FAQs on the next screen.</p>
            <div className="form-group">
              <label className="form-label">Page Name *</label>
              <input
                type="text"
                className="form-control"
                required
                value={newPageName}
                onChange={(e) => setNewPageName(e.target.value)}
                placeholder="e.g., Ransomware Incident Response"
              />
            </div>
            <div className="form-group">
              <label className="form-label">URL Slug (optional)</label>
              <input
                type="text"
                className="form-control"
                value={newPageSlug}
                onChange={(e) => setNewPageSlug(e.target.value)}
                placeholder="e.g., ransomware-incident-response"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Navbar &amp; Service Track</label>
              <select
                className="form-control"
                value={newPageTrack}
                onChange={(e) => setNewPageTrack(e.target.value)}
              >
                <option value="cyber">🛡️ Cyber Security</option>
                <option value="forensics">🔍 Digital Forensics / Investigation</option>
              </select>
            </div>
            <div className="seo-confirm-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setCreateModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? 'Creating...' : 'Create Page'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Confirmation Modal */}
      {confirmDialog && typeof document !== 'undefined' && createPortal(
        <div className="seo-modal-backdrop" onClick={() => setConfirmDialog(null)}>
          <div className="seo-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{confirmDialog.title}</h3>
            <p>{confirmDialog.message}</p>
            <div className="seo-confirm-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmDialog(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${confirmDialog.variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
                onClick={confirmDialog.onConfirm}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
        </>
      )}
    </AdminLayout>
  );
}
