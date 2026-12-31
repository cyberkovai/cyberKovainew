import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useTrack } from '../context/TrackContext';
import { usePageSeo, usePageSeoContext } from '../context/PageSeoContext';
import { getSettings } from '../api/client';
import { getAssetUrl } from '../utils/assets';

export default function PortalPage() {
  usePageSeo('portal');
  const { getPagePath } = usePageSeoContext();
  const forensicsUrl = getPagePath('forensics', '/cyber-intelligence');
  const cyberUrl = getPagePath('cyber-security', '/cyber-security');
  const aboutUrl = getPagePath('about', '/about');
  const teamUrl = getPagePath('team', '/team');
  const contactUrl = getPagePath('contact', '/contact');
  const hubUrl = getPagePath('cyber-investigation-hub', '/cyber-investigation-hub');
  const { activeTrack, switchTrack } = useTrack();
  const [activeCard, setActiveCard] = useState(activeTrack || 'forensics');
  const [settings, setSettings] = useState({});
  const navigate = useNavigate();

  useEffect(() => {
    getSettings().then((s) => s && setSettings(s)).catch(() => {});
    document.body.classList.add('portal-page');
    return () => {
      document.body.classList.remove('portal-page');
    };
  }, []);

  const handleSelectTrack = (track, targetUrl) => {
    switchTrack(track);
    navigate(targetUrl);
  };

  return (
    <>
      <Header settings={settings} />

      <main className="portal-page" style={{ paddingTop: '76px' }}>
        <section className="split-hero-stage" id="home">
          <div className="split-ambient-glow" aria-hidden="true"></div>

          <h1 className="sr-only">
            Cyber Kovai — Offensive Cybersecurity Assurance &amp; Digital Forensics Investigations
          </h1>

          <div className="container split-hero-container">
            {/* CARD 1: DIGITAL INVESTIGATION & FORENSICS */}
            <article
              className={`split-card investigation-card ${activeCard === 'forensics' ? 'active' : ''}`}
              id="cardInvestigation"
              data-track="forensics"
              tabIndex="0"
              role="region"
              aria-label="Digital Investigation and Forensics Services"
              onMouseEnter={() => setActiveCard('forensics')}
              onClick={() => handleSelectTrack('forensics', forensicsUrl)}
            >
              {/* Background Visual & Warm Monochrome Overlay */}
              <div className="split-card-bg">
                <img
                  src={getAssetUrl('assets/images/homeleft.png')}
                  alt="Investigation Intelligence and Digital Forensics"
                  className="split-card-art"
                  loading="eager"
                />
                <div className="split-card-overlay split-card-overlay-warm"></div>
              </div>

              {/* Collapsed Vertical Title & Outline 01 */}
              <div className="split-card-collapsed" aria-hidden="true">
                <div className="collapsed-track-title">Forensic Intelligence</div>
                <div className="collapsed-number">01</div>
              </div>

              {/* Expanded Content */}
              <div className="split-card-content">
                <div className="split-card-tag split-card-tag-warm">
                  <span className="tag-dash"></span>
                  <span className="tag-text">FORENSIC INTELLIGENCE</span>
                </div>

                <h2 className="split-card-title">
                  <span className="split-card-title-line">Cybercrime Investigations</span>
                  <br />
                  &amp; Digital Forensics
                </h2>

                <p className="split-card-desc">
                  Uncover digital evidence, investigate cybercrime, and trace malicious activity with expert forensic analysis, OSINT investigations, cyber fraud detection, and digital evidence recovery.
                </p>

                <div className="split-card-action">
                  <Link
                    to={forensicsUrl}
                    className="split-cta-circle split-cta-circle-warm"
                    id="investigationCtaBtn"
                    aria-label="Explore Investigation Services"
                    onClick={(e) => {
                      e.stopPropagation();
                      switchTrack('forensics');
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="7" y1="17" x2="17" y2="7"></line>
                      <polyline points="7 7 17 7 17 17"></polyline>
                    </svg>
                  </Link>
                  <Link
                    to={forensicsUrl}
                    className="split-cta-label split-cta-label-warm"
                    onClick={(e) => {
                      e.stopPropagation();
                      switchTrack('forensics');
                    }}
                  >
                    Explore Investigation Services <span>➔</span>
                  </Link>
                </div>
              </div>
            </article>

            {/* CARD 2: OFFENSIVE SECURITY & CYBER ASSURANCE */}
            <article
              className={`split-card cyber-card ${activeCard === 'cyber' ? 'active' : ''}`}
              id="cardCyber"
              data-track="cyber"
              tabIndex="0"
              role="region"
              aria-label="Cyber Security Services"
              onMouseEnter={() => setActiveCard('cyber')}
              onClick={() => handleSelectTrack('cyber', cyberUrl)}
            >
              {/* Background Visual & Overlay */}
              <div className="split-card-bg">
                <img
                  src={getAssetUrl('assets/images/rightside.png')}
                  alt="Cyber Intelligence and Defense Artwork"
                  className="split-card-art"
                  loading="eager"
                />
                <div className="split-card-overlay"></div>
              </div>

              {/* Collapsed Vertical Title & Outline 02 */}
              <div className="split-card-collapsed" aria-hidden="true">
                <div className="collapsed-track-title">Offensive Security</div>
                <div className="collapsed-number">02</div>
              </div>

              {/* Expanded Content */}
              <div className="split-card-content">
                <div className="split-card-tag">
                  <span className="tag-dash"></span>
                  <span className="tag-text">OFFENSIVE SECURITY</span>
                </div>

                <h2 className="split-card-title">
                  <span className="split-card-title-line">Offensive Security</span>
                  <br />
                  &amp; Cyber Assurance
                </h2>

                <p className="split-card-desc">
                  Proactive penetration testing, vulnerability assessments, threat detection, and security validation to identify weaknesses, strengthen your defenses, and protect critical digital assets.
                </p>

                <div className="split-card-action">
                  <Link
                    to={cyberUrl}
                    className="split-cta-circle"
                    id="cyberCtaBtn"
                    aria-label="Explore Cyber Security"
                    onClick={(e) => {
                      e.stopPropagation();
                      switchTrack('cyber');
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="7" y1="17" x2="17" y2="7"></line>
                      <polyline points="7 7 17 7 17 17"></polyline>
                    </svg>
                  </Link>
                  <Link
                    to={cyberUrl}
                    className="split-cta-label"
                    onClick={(e) => {
                      e.stopPropagation();
                      switchTrack('cyber');
                    }}
                  >
                    Explore Cyber Security <span>➔</span>
                  </Link>
                </div>
              </div>
            </article>
          </div>

          <nav className="sr-only" aria-label="Public Site Directory">
            <Link to={forensicsUrl}>Digital Forensics &amp; Cyber Investigations</Link>
            <Link to={cyberUrl}>Cyber Security Services</Link>
            <Link to={aboutUrl}>About Cyber Kovai</Link>
            <Link to={teamUrl}>Our Team</Link>
            <Link to={contactUrl}>Contact Us</Link>
            <Link to={hubUrl}>Cyber &amp; Investigation Hub</Link>
          </nav>
        </section>
      </main>

      <Footer settings={settings} />
    </>
  );
}

