import { useState, useEffect } from 'react';
import { getPublicSeoPage, adminGetSeoPagePreview } from '../api/client';
import { getAssetUrl } from '../utils/assets';

function setMetaTag(selector, attrName, attrValue, content) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content || '');
}

function setCanonicalLink(href) {
  if (typeof document === 'undefined' || !href) return;
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Fetches published (or admin-preview draft when ?seo_preview=1) SEO config
 * and updates document <head> metadata dynamically.
 */
export function usePageSeo(pageKey) {
  const [seoData, setSeoData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pageKey) return;
    let active = true;

    const isPreview =
      typeof window !== 'undefined'
      && new URLSearchParams(window.location.search).get('seo_preview') === '1'
      && Boolean(localStorage.getItem('ck_admin_token'));

    const fetcher = isPreview ? adminGetSeoPagePreview(pageKey) : getPublicSeoPage(pageKey);

    setLoading(true);
    fetcher
      .then((data) => {
        if (!active || !data) return;
        setSeoData(data);

        const seo = data.seo || {};
        if (seo.seo_title) {
          document.title = seo.seo_title;
        }
        if (seo.meta_description) {
          setMetaTag('meta[name="description"]', 'name', 'description', seo.meta_description);
        }
        if (Array.isArray(seo.seo_keywords) && seo.seo_keywords.length > 0) {
          setMetaTag('meta[name="keywords"]', 'name', 'keywords', seo.seo_keywords.join(', '));
        }
        if (seo.canonical_url) {
          setCanonicalLink(seo.canonical_url);
        }
        if (seo.og_title || seo.seo_title) {
          setMetaTag('meta[property="og:title"]', 'property', 'og:title', seo.og_title || seo.seo_title);
        }
        if (seo.og_description || seo.meta_description) {
          setMetaTag(
            'meta[property="og:description"]',
            'property',
            'og:description',
            seo.og_description || seo.meta_description
          );
        }
        if (seo.og_image) {
          setMetaTag('meta[property="og:image"]', 'property', 'og:image', getAssetUrl(seo.og_image));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pageKey]);

  return {
    seoData,
    seo: seoData?.seo || {},
    blocks: Array.isArray(seoData?.blocks) ? seoData.blocks : null,
    isPreview: Boolean(seoData?.is_preview),
    loading,
  };
}
