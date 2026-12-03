import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import LiveChatWidget from '../components/LiveChatWidget';
import { getSettings, getPublicSeoPage, adminGetSeoPagePreview } from '../api/client';
import { getAssetUrl } from '../utils/assets';
import { useTrack } from '../context/TrackContext';

const DEFAULT_ORDER = ['hero', 'cta_1', 'cta_2', 'cta_3', 'certifications', 'testimonials', 'faqs'];

function setMeta(selector, attr, name, value) {
  if (typeof document === 'undefined' || !value) return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

export default function SeoLandingPage() {
  const { slug } = useParams();
  const [settings, setSettings] = useState({});
  const [pageData, setPageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const { activeTrack, switchTrack } = useTrack();

  useEffect(() => {
    getSettings().then(setSettings).catch(() => {});
  }, []);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const isPreview =
      typeof window !== 'undefined'
      && new URLSearchParams(window.location.search).get('seo_preview') === '1'
      && Boolean(localStorage.getItem('ck_admin_token'));

    const fetcher = isPreview ? adminGetSeoPagePreview(slug) : getPublicSeoPage(slug);
    setLoading(true);
    setNotFound(false);

    fetcher
      .then((data) => {
        if (!active) return;
        if (!data) {
          setNotFound(true);
          return;
        }
        setPageData(data);

        const resolvedTrack = data.content?.track
          || (slug.includes('forensic') || slug.includes('investigation') || slug.includes('ransomware') ? 'forensics' : 'cyber');
        switchTrack(resolvedTrack);

        const seo = data.seo || {};
        if (seo.seo_title) document.title = seo.seo_title;
        if (seo.meta_description) setMeta('meta[name="description"]', 'name', 'description', seo.meta_description);
        if (Array.isArray(seo.seo_keywords) && seo.seo_keywords.length > 0) {
          setMeta('meta[name="keywords"]', 'name', 'keywords', seo.seo_keywords.join(', '));
        }
        if (seo.og_title || seo.seo_title) {
          setMeta('meta[property="og:title"]', 'property', 'og:title', seo.og_title || seo.seo_title);
        }
        if (seo.og_description || seo.meta_description) {
          setMeta('meta[property="og:description"]', 'property', 'og:description', seo.og_description || seo.meta_description);
        }
        if (seo.og_image) {
          setMeta('meta[property="og:image"]', 'property', 'og:image', getAssetUrl(seo.og_image));
        }
        if (seo.canonical_url && typeof document !== 'undefined') {
          let link = document.head.querySelector('link[rel="canonical"]');
          if (!link) {
            link = document.createElement('link');
            link.setAttribute('rel', 'canonical');
            document.head.appendChild(link);
          }
          link.setAttribute('href', seo.canonical_url);
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const content = pageData?.content || {};
  const pageTrack = content.track
    || (slug && (slug.includes('forensic') || slug.includes('investigation') || slug.includes('ransomware')) ? 'forensics' : (pageData ? 'cyber' : activeTrack));
  const hero = content.hero || {};
  const ctas = Array.isArray(content.ctas) ? content.ctas : [];
  const certifications = content.certifications || {};
  const testimonials = content.testimonials || {};
  const faqs = content.faqs || {};
  const sectionOrder = Array.isArray(content.section_order) && content.section_order.length > 0
    ? content.section_order
    : DEFAULT_ORDER;

  const renderBtn = (label, url, className = 'btn primary-btn') => {
    if (!label) return null;
    const target = url || '/contact';
    if (/^https?:\/\//i.test(target)) {
      return (
        <a href={target} target="_blank" rel="noopener noreferrer" className={className}>
          {label} ➔
        </a>
      );
    }
    return (
      <Link to={target} className={className}>
        {label} ➔
      </Link>
    );
  };

  const renderHero = () => {
    const layout = hero.layout || 'split-right';
    const textAlign = hero.text_align === 'center' ? 'center' : 'left';
    const isCentered = layout === 'centered';
    const isOverlay = layout === 'overlay';
    const imgLeft = layout === 'split-left';

    if (isOverlay) {
      return (
        <section
          key="hero"
          className="section"
          style={{
            padding: '5rem 1rem',
            backgroundImage: hero.image_url
              ? `linear-gradient(135deg, rgba(5,5,17,0.82), rgba(10,10,31,0.72)), url("${getAssetUrl(hero.image_url)}")`
              : 'linear-gradient(135deg, rgba(158,62,255,0.18), rgba(0,229,255,0.08))',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            borderRadius: '20px',
            margin: '0 auto 2rem',
            maxWidth: '1200px',
            border: '1px solid rgba(158, 62, 255, 0.28)',
          }}
        >
          <div className="container" style={{ maxWidth: '820px', textAlign }}>
            {hero.badge && (
              <span className="section-tag" style={{ marginBottom: '0.9rem', display: 'inline-block' }}>
                {hero.badge}
              </span>
            )}
            <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3.1rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '1rem' }}>
              {hero.heading || pageData.page_name}
            </h1>
            {hero.subheading && (
              <p style={{ color: '#d4d1ea', fontSize: '1.1rem', lineHeight: 1.7, marginBottom: '1.75rem' }}>
                {hero.subheading}
              </p>
            )}
            {renderBtn(hero.button_label, hero.button_url)}
          </div>
        </section>
      );
    }

    const heroImg = hero.image_url ? (
      <div>
        <img
          src={getAssetUrl(hero.image_url)}
          alt={hero.heading || pageData.page_name}
          style={{
            width: '100%',
            maxHeight: '440px',
            objectFit: 'cover',
            borderRadius: '18px',
            border: '1px solid rgba(158, 62, 255, 0.3)',
            boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
          }}
        />
      </div>
    ) : null;

    return (
      <section key="hero" className="section" style={{ padding: '3.5rem 0' }}>
        <div
          className="container"
          style={{
            display: isCentered ? 'flex' : 'grid',
            flexDirection: isCentered ? 'column' : undefined,
            gridTemplateColumns: !isCentered && heroImg ? 'repeat(auto-fit, minmax(300px, 1fr))' : '1fr',
            gap: '2.5rem',
            alignItems: 'center',
            textAlign: isCentered ? 'center' : textAlign,
          }}
        >
          {!isCentered && imgLeft && heroImg}
          <div style={{ maxWidth: isCentered ? '820px' : 'none', margin: isCentered ? '0 auto' : 0 }}>
            {hero.badge && (
              <span className="section-tag" style={{ marginBottom: '0.9rem', display: 'inline-block' }}>
                {hero.badge}
              </span>
            )}
            <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3.1rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '1rem' }}>
              {hero.heading || pageData.page_name}
            </h1>
            {hero.subheading && (
              <p style={{ color: '#b8b5d1', fontSize: '1.1rem', lineHeight: 1.7, marginBottom: '1.75rem' }}>
                {hero.subheading}
              </p>
            )}
            {renderBtn(hero.button_label, hero.button_url)}
          </div>
          {!isCentered && !imgLeft && heroImg}
          {isCentered && heroImg}
        </div>
      </section>
    );
  };

  const renderCta = (ctaIdx) => {
    const cta = ctas[ctaIdx];
    if (!cta || cta.enabled === false) return null;
    const layout = cta.layout || (cta.image_position === 'left' ? 'split-left' : 'split-right');
    const textAlign = cta.text_align || (layout === 'centered' ? 'center' : 'left');
    const imgLeft = layout === 'split-left';
    const isCentered = layout === 'centered';
    const isBanner = layout === 'banner';

    const ctaImg = cta.image_url ? (
      <img
        src={getAssetUrl(cta.image_url)}
        alt={cta.heading || `CTA ${ctaIdx + 1}`}
        style={{ width: '100%', maxHeight: '320px', objectFit: 'cover', borderRadius: '14px' }}
      />
    ) : null;

    return (
      <section key={cta.id || `cta_${ctaIdx}`} style={{ padding: '1.5rem 1rem' }}>
        <div
          className="container"
          style={{
            maxWidth: isBanner ? '100%' : undefined,
            backgroundColor: cta.bg_color || '#0e1030',
            backgroundImage: isBanner && cta.image_url
              ? `linear-gradient(135deg, rgba(5,5,17,0.78), rgba(10,10,31,0.68)), url("${getAssetUrl(cta.image_url)}")`
              : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            color: cta.text_color || '#f5f3ff',
            borderRadius: isBanner ? 0 : '20px',
            border: '1px solid rgba(158, 62, 255, 0.28)',
            padding: '2.5rem',
            display: isCentered || isBanner ? 'flex' : 'grid',
            flexDirection: isCentered || isBanner ? 'column' : undefined,
            gridTemplateColumns: !isCentered && !isBanner && ctaImg ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr',
            gap: '2rem',
            alignItems: 'center',
            textAlign,
          }}
        >
          {!isCentered && !isBanner && imgLeft && ctaImg}
          <div style={{ maxWidth: isCentered || isBanner ? '780px' : 'none', margin: textAlign === 'center' ? '0 auto' : 0 }}>
            {cta.heading && (
              <h2 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.1rem)', fontWeight: 700, marginBottom: '0.75rem', color: cta.text_color || '#f5f3ff' }}>
                {cta.heading}
              </h2>
            )}
            {cta.supporting_text && (
              <p style={{ fontSize: '1.02rem', lineHeight: 1.65, opacity: 0.88, marginBottom: '1.35rem', color: cta.text_color || '#f5f3ff' }}>
                {cta.supporting_text}
              </p>
            )}
            {renderBtn(cta.button_label, cta.button_url)}
          </div>
          {!isCentered && !isBanner && !imgLeft && ctaImg}
          {isCentered && ctaImg}
        </div>
      </section>
    );
  };

  const renderCertifications = () => {
    if (!Array.isArray(certifications.items) || certifications.items.length === 0) return null;
    const cols = Number(certifications.columns || 3);
    const align = certifications.text_align === 'left' ? 'left' : 'center';
    return (
      <section key="certifications" className="section" style={{ padding: '3.5rem 0' }}>
        <div className="container">
          <div className="section-heading text-center" style={{ marginBottom: '2.5rem' }}>
            <h2>{certifications.heading || 'Accreditations & Certifications'}</h2>
            {certifications.subtitle && <p>{certifications.subtitle}</p>}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(auto-fit, minmax(${cols >= 4 ? 200 : cols === 2 ? 320 : 250}px, 1fr))`,
              gap: '1.25rem',
            }}
          >
            {certifications.items.map((cert, i) => (
              <div
                key={cert.id || i}
                style={{
                  background: 'rgba(13, 13, 38, 0.75)',
                  border: '1px solid rgba(158, 62, 255, 0.24)',
                  borderRadius: '14px',
                  padding: '1.5rem',
                  textAlign: align,
                }}
              >
                {cert.image_url && (
                  <img
                    src={getAssetUrl(cert.image_url)}
                    alt={cert.name}
                    style={{
                      height: '64px',
                      width: 'auto',
                      objectFit: 'contain',
                      margin: align === 'center' ? '0 auto 1rem' : '0 0 1rem',
                    }}
                  />
                )}
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem' }}>{cert.name}</h3>
                {cert.issuer && <p style={{ fontSize: '0.86rem', color: '#9a97b4', margin: 0 }}>{cert.issuer}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  };

  const renderTestimonials = () => {
    if (!Array.isArray(testimonials.items) || testimonials.items.length === 0) return null;
    const layout = testimonials.layout || 'grid-3';
    const isList = layout === 'list';
    const minCol = layout === 'grid-2' ? 360 : 270;
    return (
      <section key="testimonials" className="section" style={{ padding: '3.5rem 0' }}>
        <div className="container" style={{ maxWidth: isList ? '880px' : undefined }}>
          <div className="section-heading text-center" style={{ marginBottom: '2.5rem' }}>
            <h2>{testimonials.heading || 'What Our Clients Say'}</h2>
            {testimonials.subtitle && <p>{testimonials.subtitle}</p>}
          </div>
          <div
            style={{
              display: isList ? 'flex' : 'grid',
              flexDirection: isList ? 'column' : undefined,
              gridTemplateColumns: isList ? undefined : `repeat(auto-fit, minmax(${minCol}px, 1fr))`,
              gap: '1.25rem',
            }}
          >
            {testimonials.items.map((t, i) => (
              <div
                key={t.id || i}
                style={{
                  background: 'rgba(13, 13, 38, 0.75)',
                  border: '1px solid rgba(158, 62, 255, 0.24)',
                  borderRadius: '16px',
                  padding: '1.65rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1.25rem',
                }}
              >
                <p style={{ color: '#e2e0f5', lineHeight: 1.7, margin: 0 }}>&ldquo;{t.quote}&rdquo;</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  {t.avatar_url && (
                    <img
                      src={getAssetUrl(t.avatar_url)}
                      alt={t.name}
                      style={{ width: '46px', height: '46px', borderRadius: '50%', objectFit: 'cover' }}
                    />
                  )}
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.95rem' }}>{t.name}</strong>
                    {t.role && <span style={{ fontSize: '0.82rem', color: '#9a97b4' }}>{t.role}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  };

  const renderFaqs = () => {
    if (!Array.isArray(faqs.items) || faqs.items.length === 0) return null;
    const isGrid = faqs.layout === 'grid-2';
    return (
      <section key="faqs" className="section" style={{ padding: '3.5rem 0' }}>
        <div className="container" style={{ maxWidth: isGrid ? '1140px' : '880px' }}>
          <div className="section-heading text-center" style={{ marginBottom: '2.25rem' }}>
            <h2>{faqs.heading || 'Frequently Asked Questions'}</h2>
            {faqs.subtitle && <p>{faqs.subtitle}</p>}
          </div>
          {isGrid ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.1rem' }}>
              {faqs.items.map((f, i) => (
                <div
                  key={f.id || i}
                  style={{
                    background: 'rgba(13, 13, 38, 0.75)',
                    border: '1px solid rgba(158, 62, 255, 0.24)',
                    borderRadius: '14px',
                    padding: '1.35rem',
                  }}
                >
                  <h3 style={{ fontSize: '1.02rem', fontWeight: 700, marginBottom: '0.6rem', color: '#f5f3ff' }}>
                    {f.question}
                  </h3>
                  <p style={{ color: '#b8b5d1', lineHeight: 1.65, margin: 0 }}>{f.answer}</p>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {faqs.items.map((f, i) => {
                const isOpen = openFaq === i;
                return (
                  <div
                    key={f.id || i}
                    style={{
                      background: 'rgba(13, 13, 38, 0.75)',
                      border: '1px solid rgba(158, 62, 255, 0.24)',
                      borderRadius: '12px',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : i)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '1.1rem 1.25rem',
                        background: 'transparent',
                        border: 'none',
                        color: '#f5f3ff',
                        fontWeight: 600,
                        fontSize: '1rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <span>{f.question}</span>
                      <span style={{ color: '#c06cff', fontSize: '1.25rem' }}>{isOpen ? '−' : '+'}</span>
                    </button>
                    {isOpen && (
                      <div style={{ padding: '0 1.25rem 1.15rem', color: '#b8b5d1', lineHeight: 1.7 }}>
                        {f.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  };

  const sectionRenderers = {
    hero: renderHero,
    cta_1: () => renderCta(0),
    cta_2: () => renderCta(1),
    cta_3: () => renderCta(2),
    certifications: renderCertifications,
    testimonials: renderTestimonials,
    faqs: renderFaqs,
  };

  return (
    <>
      <Header settings={settings} forceTrack={pageTrack} />

      <main className="df-page" style={{ minHeight: '70vh', paddingTop: '6.5rem', paddingBottom: '4rem' }}>
        {loading ? (
          <div className="container" style={{ textAlign: 'center', padding: '5rem 1rem', color: '#9a97b4' }}>
            Loading page...
          </div>
        ) : notFound ? (
          <div className="container" style={{ textAlign: 'center', padding: '5rem 1rem' }}>
            <h1 style={{ fontSize: '2.2rem', marginBottom: '1rem' }}>Page Not Found</h1>
            <p style={{ color: '#9a97b4', marginBottom: '2rem' }}>
              This page is either unpublished or does not exist.
            </p>
            <Link to="/" className="btn primary-btn">
              Return Home ➔
            </Link>
          </div>
        ) : (
          <>
            {pageData?.is_preview && (
              <div
                style={{
                  background: 'rgba(255, 171, 0, 0.14)',
                  borderBottom: '1px solid rgba(255, 171, 0, 0.35)',
                  color: '#ffab00',
                  textAlign: 'center',
                  padding: '0.55rem 1rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                Admin Draft Preview Mode — Unpublished changes are visible only to you.
              </div>
            )}

            {sectionOrder.map((key) => (sectionRenderers[key] ? sectionRenderers[key]() : null))}
          </>
        )}
      </main>

      <Footer settings={settings} />
      <LiveChatWidget settings={settings} />
    </>
  );
}
