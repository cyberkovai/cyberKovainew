import React from 'react';
import { Link } from 'react-router-dom';
import { getAssetUrl } from '../utils/assets';

/**
 * Renders either a dynamic custom Content Section or a dynamic CTA Block.
 * Used on public website pages AND inside the Admin Live Preview.
 */
export default function DynamicSeoBlock({ block, isPreview = false }) {
  if (!block || block.visible === false) return null;

  if (block.type === 'cta') {
    const align = block.alignment === 'right' ? 'right' : 'left';
    const bgColor = block.bg_color || '#0d102b';
    const textColor = block.text_color || '#f5f3ff';
    const bgImage = block.bg_image ? getAssetUrl(block.bg_image) : '';
    const btnUrl = block.button_url || '/contact';
    const isExternal = /^https?:\/\//i.test(btnUrl);

    return (
      <section
        className="ck-dynamic-cta-section"
        style={{
          padding: isPreview ? '1.5rem' : '3.5rem 1.5rem',
          margin: isPreview ? 0 : '1.5rem auto',
          maxWidth: isPreview ? '100%' : '1200px',
          borderRadius: '18px',
          backgroundColor: bgColor,
          backgroundImage: bgImage
            ? `linear-gradient(135deg, rgba(5,5,17,0.72), rgba(10,10,31,0.62)), url("${bgImage}")`
            : 'linear-gradient(135deg, rgba(158,62,255,0.16), rgba(0,229,255,0.08))',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          border: '1px solid rgba(158, 62, 255, 0.28)',
          color: textColor,
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: align === 'right' ? 'flex-end' : 'flex-start',
            textAlign: align,
            gap: '0.9rem',
            maxWidth: '760px',
            marginLeft: align === 'right' ? 'auto' : 0,
            marginRight: align === 'right' ? 0 : 'auto',
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: isPreview ? '1.35rem' : 'clamp(1.6rem, 3vw, 2.25rem)',
              fontWeight: 700,
              lineHeight: 1.2,
              color: textColor,
            }}
          >
            {block.heading || 'Ready to Strengthen Your Security Posture?'}
          </h2>
          {block.supporting_text && (
            <p
              style={{
                margin: 0,
                fontSize: isPreview ? '0.92rem' : '1.05rem',
                lineHeight: 1.6,
                color: textColor,
                opacity: 0.88,
              }}
            >
              {block.supporting_text}
            </p>
          )}
          {block.button_label && (
            <div style={{ marginTop: '0.35rem' }}>
              {isPreview ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.7rem 1.4rem',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #9e3eff, #6412b8)',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.92rem',
                  }}
                >
                  {block.button_label} →
                </span>
              ) : isExternal ? (
                <a
                  href={btnUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.8rem 1.6rem',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #9e3eff, #6412b8)',
                    color: '#ffffff',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  {block.button_label} →
                </a>
              ) : (
                <Link
                  to={btnUrl}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.8rem 1.6rem',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #9e3eff, #6412b8)',
                    color: '#ffffff',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  {block.button_label} →
                </Link>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  // Custom Content Section (not built-in)
  const imagePos = block.image_position === 'left' ? 'left' : 'right';
  const primaryImg = block.image_url ? getAssetUrl(block.image_url) : '';
  const gallery = Array.isArray(block.images) ? block.images.filter((img) => img && img.url) : [];
  const hasVisual = Boolean(primaryImg || gallery.length > 0);

  return (
    <section
      className="ck-dynamic-content-section"
      style={{
        padding: isPreview ? '1.5rem' : '3.5rem 1.5rem',
        maxWidth: '1200px',
        margin: isPreview ? '0 auto' : '1.5rem auto',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: hasVisual ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr',
          gap: '2.25rem',
          alignItems: 'center',
          background: 'rgba(13, 13, 38, 0.65)',
          border: '1px solid rgba(158, 62, 255, 0.2)',
          borderRadius: '18px',
          padding: isPreview ? '1.5rem' : '2.5rem',
        }}
      >
        {hasVisual && imagePos === 'left' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {primaryImg && (
              <img
                src={primaryImg}
                alt={block.heading || block.label || 'Section visual'}
                style={{ width: '100%', borderRadius: '12px', objectFit: 'cover', maxHeight: '360px' }}
              />
            )}
            {gallery.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.6rem' }}>
                {gallery.map((img, i) => (
                  <img
                    key={img.url + i}
                    src={getAssetUrl(img.url)}
                    alt={img.alt || `Gallery ${i + 1}`}
                    style={{ width: '100%', height: '85px', objectFit: 'cover', borderRadius: '8px' }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          {block.heading && (
            <h2 style={{ color: '#f5f3ff', fontSize: isPreview ? '1.35rem' : '1.9rem', fontWeight: 700, marginBottom: '0.85rem' }}>
              {block.heading}
            </h2>
          )}
          {block.paragraph && (
            <p style={{ color: '#b8b5d1', fontSize: '1.02rem', lineHeight: 1.7, whiteSpace: 'pre-line', margin: 0 }}>
              {block.paragraph}
            </p>
          )}
          {Array.isArray(block.seo_keywords) && block.seo_keywords.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '1rem' }}>
              {block.seo_keywords.map((kw, idx) => (
                <span
                  key={kw + idx}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    background: 'rgba(158, 62, 255, 0.14)',
                    border: '1px solid rgba(158, 62, 255, 0.32)',
                    color: '#d8b4fe',
                  }}
                >
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>

        {hasVisual && imagePos === 'right' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {primaryImg && (
              <img
                src={primaryImg}
                alt={block.heading || block.label || 'Section visual'}
                style={{ width: '100%', borderRadius: '12px', objectFit: 'cover', maxHeight: '360px' }}
              />
            )}
            {gallery.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.6rem' }}>
                {gallery.map((img, i) => (
                  <img
                    key={img.url + i}
                    src={getAssetUrl(img.url)}
                    alt={img.alt || `Gallery ${i + 1}`}
                    style={{ width: '100%', height: '85px', objectFit: 'cover', borderRadius: '8px' }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
