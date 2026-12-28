import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import LiveChatWidget from '../components/LiveChatWidget';
import { getSettings, getSections, getPublicSeoPages } from '../api/client';
import { useTrack } from '../context/TrackContext';
import { usePageSeo, usePageSeoContext } from '../context/PageSeoContext';

function normalizePagePath(page) {
  const raw = page.route_path || page.seo?.url_slug || page.page_key || '';
  if (!raw) return '/';
  return raw.startsWith('/') ? raw : `/${raw}`;
}

export default function CyberInvestigationDirectoryPage() {
  usePageSeo('cyber-investigation-hub');
  const { getPagePath } = usePageSeoContext();
  const location = useLocation();
  const { activeTrack, switchTrack } = useTrack();
  const [settings, setSettings] = useState({});
  const [sections, setSections] = useState({});
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const section = params.get('section');
    if (section === 'cyber' || section === 'forensics') {
      switchTrack(section);
    }
  }, [location.search, switchTrack]);

  useEffect(() => {
    document.title = 'Cyber & Investigation Hub | Cyber Kovai';
    getSettings().then(setSettings).catch(() => {});
    getSections().then((s) => s && setSections(s)).catch(() => {});

    getPublicSeoPages()
      .then((data) => {
        setPages(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setPages([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const homeUrl =
    activeTrack === 'cyber'
      ? getPagePath('cyber-security', '/cyber-security')
      : getPagePath('forensics', '/cyber-intelligence');

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <>
      <Header settings={settings} />

      <main className="legal-policy-page">
        <section
          className="about-hero-header"
          style={{
            position: 'relative',
            padding: '7rem 0 3.5rem',
            background:
              'radial-gradient(circle at 50% 0%, rgba(139, 32, 255, 0.15) 0%, transparent 65%), #050511',
          }}
        >
          <div className="container">
            <div
              className="breadcrumb"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.85rem',
                color: 'var(--text-secondary)',
                marginBottom: '1.25rem',
              }}
            >
              <Link to={homeUrl} style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>
                Home
              </Link>
              <span className="sep" style={{ opacity: 0.4 }}>/</span>
              <span className="current" style={{ color: '#fff' }}>
                Cyber &amp; Investigation Hub
              </span>
            </div>

            <h1 className="page-title" style={{ marginBottom: '0.75rem' }}>
              Cyber &amp; Investigation <span className="gradient-text">Hub</span>
            </h1>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '680px', margin: 0 }}>
              Explore our specialized cybersecurity, threat intelligence, and digital investigation resource pages.
            </p>
          </div>
        </section>

        <section className="section" style={{ padding: '3rem 0 5rem' }}>
          <div className="container">
            {loading ? (
              <p style={{ color: 'var(--text-secondary)' }}>Loading cyber &amp; investigation pages...</p>
            ) : pages.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>
                No cyber or investigation pages are currently published.
              </p>
            ) : (
              <ul
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'grid',
                  gap: '0.85rem',
                }}
              >
                {pages.map((page) => {
                  const path = normalizePagePath(page);
                  const fullUrl = `${origin}${path}`;
                  const title = page.page_name || page.seo?.seo_title || page.page_key;

                  return (
                    <li
                      key={page.page_key || path}
                      style={{
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '12px',
                        padding: '1rem 1.25rem',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <Link
                          to={path}
                          style={{
                            color: '#ffffff',
                            fontWeight: 600,
                            fontSize: '1.05rem',
                            textDecoration: 'none',
                          }}
                        >
                          {title}
                        </Link>
                        <div
                          style={{
                            marginTop: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--text-secondary)',
                            wordBreak: 'break-all',
                          }}
                        >
                          <Link
                            to={path}
                            style={{ color: '#a78bfa', textDecoration: 'underline' }}
                          >
                            {fullUrl}
                          </Link>
                        </div>
                      </div>

                      <Link
                        to={path}
                        style={{
                          color: '#c4b5fd',
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          textDecoration: 'none',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Visit Page ➔
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </main>

      <Footer settings={settings} sections={sections} />
      <LiveChatWidget settings={settings} />
    </>
  );
}
