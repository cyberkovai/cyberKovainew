import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { getPublicPageSeo } from '../api/client';

const PageSeoContext = createContext({
  pageSeoList: [],
  pageSeoMap: {},
  loaded: false,
  refreshPageSeo: () => Promise.resolve(),
  getPagePath: (_key, fallback) => fallback,
  getServicePath: (slug, query = '') => `/services/${slug}${query}`,
  findBuiltinPageBySlug: () => null,
});

function upsertMetaTag(name, content) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[name="${name}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalTag(href) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

const CACHE_KEY = 'ck_page_seo_cache';

function readCachedPageSeo() {
  try {
    if (typeof sessionStorage === 'undefined') return [];
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function PageSeoProvider({ children }) {
  const initialCache = useMemo(() => readCachedPageSeo(), []);
  const [pageSeoList, setPageSeoList] = useState(initialCache);
  const [loaded, setLoaded] = useState(initialCache.length > 0);

  const refreshPageSeo = useCallback(async () => {
    try {
      const data = await getPublicPageSeo();
      if (Array.isArray(data)) {
        setPageSeoList(data);
        try {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
          }
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch {
      // Keep existing or empty list on error
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshPageSeo();
    const safetyTimer = setTimeout(() => setLoaded(true), 3000);
    return () => clearTimeout(safetyTimer);
  }, [refreshPageSeo]);

  const pageSeoMap = useMemo(() => {
    const map = {};
    for (const item of pageSeoList) {
      if (item?.page_key) map[item.page_key] = item;
    }
    return map;
  }, [pageSeoList]);

  const getPagePath = useCallback(
    (pageKey, fallbackPath = '/') => {
      const entry = pageSeoMap[pageKey];
      if (!entry) return fallbackPath;
      return entry.route_path || fallbackPath;
    },
    [pageSeoMap],
  );

  const getServicePath = useCallback(
    (serviceSlug, query = '') => {
      const base = getPagePath(`service:${serviceSlug}`, `/services/${serviceSlug}`);
      return `${base}${query}`;
    },
    [getPagePath],
  );

  const findBuiltinPageBySlug = useCallback(
    (slug) => {
      if (!slug) return null;
      const clean = String(slug).replace(/^\/+|\/+$/g, '').toLowerCase();
      return (
        pageSeoList.find((item) => {
          const itemSlug = String(item.url_slug || '').replace(/^\/+|\/+$/g, '').toLowerCase();
          return itemSlug && itemSlug === clean;
        }) || null
      );
    },
    [pageSeoList],
  );

  const value = useMemo(
    () => ({
      pageSeoList,
      pageSeoMap,
      loaded,
      refreshPageSeo,
      getPagePath,
      getServicePath,
      findBuiltinPageBySlug,
    }),
    [pageSeoList, pageSeoMap, loaded, refreshPageSeo, getPagePath, getServicePath, findBuiltinPageBySlug],
  );

  return <PageSeoContext.Provider value={value}>{children}</PageSeoContext.Provider>;
}

export function usePageSeoContext() {
  return useContext(PageSeoContext);
}

export function usePageSeo(pageKey) {
  const { pageSeoMap } = usePageSeoContext();
  const entry = pageKey ? pageSeoMap[pageKey] : null;

  useEffect(() => {
    if (!entry) return;
    if (entry.seo_title) {
      document.title = entry.seo_title;
    }
    upsertMetaTag('description', entry.meta_description || '');
    upsertCanonicalTag(entry.canonical_url || '');
  }, [entry]);

  return entry;
}
