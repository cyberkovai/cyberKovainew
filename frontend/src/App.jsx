import React from 'react';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { PageSeoProvider, usePageSeoContext } from './context/PageSeoContext';
import ScrollToTop from './components/ScrollToTop';
import ScrollToTopButton from './components/ScrollToTopButton';

// Public Pages
import PortalPage from './pages/PortalPage';
import CyberSecurityPage from './pages/CyberSecurityPage';
import ForensicsPage from './pages/ForensicsPage';
import ServiceDetailPage from './pages/ServiceDetailPage';
import AboutPage from './pages/AboutPage';
import TeamPage from './pages/TeamPage';
import ContactPage from './pages/ContactPage';
import LegalPage from './pages/LegalPage';
import SeoLandingPage from './pages/SeoLandingPage';
import CyberInvestigationDirectoryPage from './pages/CyberInvestigationDirectoryPage';

// Admin Pages
import AdminLogin from './admin/AdminLogin';
import AdminVerify2FA from './admin/AdminVerify2FA';
import AdminDashboard from './admin/AdminDashboard';
import AdminCyberServices from './admin/AdminCyberServices';
import AdminCyberPractices from './admin/AdminCyberPractices';
import AdminInvestigationServices from './admin/AdminInvestigationServices';
import AdminThreats from './admin/AdminThreats';
import AdminTestimonials from './admin/AdminTestimonials';
import AdminClients from './admin/AdminClients';
import AdminAccreditations from './admin/AdminAccreditations';
import AdminTeam from './admin/AdminTeam';
import AdminFaqs from './admin/AdminFaqs';
import AdminLegalPages from './admin/AdminLegalPages';
import AdminSectionVisibility from './admin/AdminSectionVisibility';
import AdminSettings from './admin/AdminSettings';
import AdminProfile from './admin/AdminProfile';
import AdminSeoManagement from './admin/AdminSeoManagement';

function DigitalForensicsRoute() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  if (searchParams.get('section') === 'cyber') {
    return <Navigate to={`/cyber-security${location.search}`} replace />;
  }
  return <ForensicsPage />;
}

function ProtectedAdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div style={{ color: '#fff', textAlign: 'center', padding: '4rem' }}>Checking authorization...</div>;
  }
  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }
  return children;
}

function renderMatchedBuiltinPage(matched) {
  if (!matched) return null;
  switch (matched.page_key) {
    case 'portal':
      return <PortalPage />;
    case 'cyber-security':
      return <CyberSecurityPage />;
    case 'forensics':
      return <ForensicsPage />;
    case 'about':
      return <AboutPage />;
    case 'team':
      return <TeamPage />;
    case 'contact':
      return <ContactPage />;
    case 'cyber-investigation-hub':
      return <CyberInvestigationDirectoryPage />;
    case 'privacy-policy':
      return <LegalPage defaultKey="privacy" />;
    case 'terms-conditions':
      return <LegalPage defaultKey="terms" />;
    case 'security-disclosure':
      return <LegalPage defaultKey="disclosure" />;
    default:
      if (matched.page_key && matched.page_key.startsWith('service:')) {
        const svcSlug = matched.service_slug || matched.page_key.slice('service:'.length);
        return <ServiceDetailPage overrideSlug={svcSlug} />;
      }
      return null;
  }
}

function BuiltinRoute({ pageKey, element }) {
  const location = useLocation();
  const { loaded, pageSeoMap } = usePageSeoContext();
  const entry = pageSeoMap[pageKey];

  if (loaded && entry?.route_path && entry.route_path !== location.pathname) {
    return <Navigate to={`${entry.route_path}${location.search}${location.hash}`} replace />;
  }

  return element;
}

function DynamicSlugOrSeoRoute() {
  const { slug } = useParams();
  const { loaded, findBuiltinPageBySlug } = usePageSeoContext();

  if (!loaded) {
    return (
      <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9a97b4' }}>
        Loading page...
      </div>
    );
  }

  const matched = findBuiltinPageBySlug(slug);
  const rendered = renderMatchedBuiltinPage(matched);
  if (rendered) return rendered;

  return <SeoLandingPage />;
}

function CatchAllRoute() {
  const location = useLocation();
  const { loaded, findBuiltinPageBySlug } = usePageSeoContext();

  if (!loaded) {
    return (
      <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9a97b4' }}>
        Loading page...
      </div>
    );
  }

  const matched = findBuiltinPageBySlug(location.pathname);
  const rendered = renderMatchedBuiltinPage(matched);
  if (rendered) return rendered;

  return <Navigate to="/" replace />;
}

export default function App() {
  return (
    <PageSeoProvider>
      <ScrollToTop />
      <Routes>
      {/* Selection Portal */}
      <Route path="/" element={<PortalPage />} />
      <Route path="/index.php" element={<PortalPage />} />

      {/* Cyber Security Track */}
      <Route path="/cyber-security" element={<BuiltinRoute pageKey="cyber-security" element={<CyberSecurityPage />} />} />
      <Route path="/cyber-security.php" element={<CyberSecurityPage />} />
      <Route path="/cybersecurity" element={<CyberSecurityPage />} />
      <Route path="/cybersecurity.php" element={<CyberSecurityPage />} />
      <Route path="/cyber-security/services" element={<CyberSecurityPage />} />
      <Route path="/cybersecurity/services" element={<CyberSecurityPage />} />

      {/* Forensics Track */}
      <Route path="/digital-forensics" element={<DigitalForensicsRoute />} />
      <Route path="/digital-forensics.php" element={<DigitalForensicsRoute />} />
      <Route path="/digitalforensics" element={<DigitalForensicsRoute />} />
      <Route path="/digitalforensics.php" element={<DigitalForensicsRoute />} />
      <Route path="/digital-forensics/services" element={<ForensicsPage />} />
      <Route path="/digitalforensics/services" element={<ForensicsPage />} />
      <Route path="/cyber-intelligence" element={<BuiltinRoute pageKey="forensics" element={<ForensicsPage />} />} />
      <Route path="/cyber-intelligence.php" element={<ForensicsPage />} />
      <Route path="/cyber-intelligence/services" element={<ForensicsPage />} />
      <Route path="/investigation" element={<ForensicsPage />} />
      <Route path="/investigation.php" element={<ForensicsPage />} />
      <Route path="/forensics" element={<ForensicsPage />} />
      <Route path="/forensics.php" element={<ForensicsPage />} />

      {/* About Us & Team */}
      <Route path="/about" element={<BuiltinRoute pageKey="about" element={<AboutPage />} />} />
      <Route path="/about.php" element={<AboutPage />} />
      <Route path="/team" element={<BuiltinRoute pageKey="team" element={<TeamPage />} />} />
      <Route path="/team.php" element={<TeamPage />} />
      <Route path="/our-team" element={<TeamPage />} />

      {/* Contact Us */}
      <Route path="/contact" element={<BuiltinRoute pageKey="contact" element={<ContactPage />} />} />
      <Route path="/contact.php" element={<ContactPage />} />

      {/* Cyber & Investigation Hub (Directory of SEO Pages) */}
      <Route path="/cyber-investigation-hub" element={<BuiltinRoute pageKey="cyber-investigation-hub" element={<CyberInvestigationDirectoryPage />} />} />
      <Route path="/cyber-investigation-hub.php" element={<CyberInvestigationDirectoryPage />} />

      {/* Admin-Created Dynamic SEO Pages (also resolves custom built-in page slugs) */}
      <Route path="/:slug" element={<DynamicSlugOrSeoRoute />} />
      <Route path="/seo/:slug" element={<SeoLandingPage />} />
      <Route path="/p/:slug" element={<SeoLandingPage />} />

      {/* Service Detail Dynamic Pages */}
      <Route path="/services/:slug" element={<ServiceDetailPage />} />
      <Route path="/services/:slug.php" element={<ServiceDetailPage />} />
      <Route path="/cyber-security/services/:slug" element={<ServiceDetailPage />} />
      <Route path="/cybersecurity/services/:slug" element={<ServiceDetailPage />} />
      <Route path="/digital-forensics/services/:slug" element={<ServiceDetailPage />} />
      <Route path="/cyber-intelligence/services/:slug" element={<ServiceDetailPage />} />
      <Route path="/investigation/services/:slug" element={<ServiceDetailPage />} />

      {/* Legal & Compliance Policies */}
      <Route path="/legal" element={<LegalPage />} />
      <Route path="/legal.php" element={<LegalPage />} />
      <Route path="/privacy-policy" element={<BuiltinRoute pageKey="privacy-policy" element={<LegalPage defaultKey="privacy" />} />} />
      <Route path="/privacy-policy.php" element={<LegalPage defaultKey="privacy" />} />
      <Route path="/terms-conditions" element={<BuiltinRoute pageKey="terms-conditions" element={<LegalPage defaultKey="terms" />} />} />
      <Route path="/terms-conditions.php" element={<LegalPage defaultKey="terms" />} />
      <Route path="/security-disclosure" element={<BuiltinRoute pageKey="security-disclosure" element={<LegalPage defaultKey="disclosure" />} />} />
      <Route path="/security-disclosure.php" element={<LegalPage defaultKey="disclosure" />} />

      {/* Admin Authentication */}
      <Route path="/login" element={<AdminLogin />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin/login.php" element={<AdminLogin />} />
      <Route path="/admin/verify-2fa" element={<AdminVerify2FA />} />
      <Route path="/admin/verify-2fa.php" element={<AdminVerify2FA />} />

      {/* Admin Protected Console */}
      <Route path="/admin" element={<ProtectedAdminRoute><AdminDashboard /></ProtectedAdminRoute>} />
      <Route path="/admin/index" element={<ProtectedAdminRoute><AdminDashboard /></ProtectedAdminRoute>} />
      <Route path="/admin/index.php" element={<ProtectedAdminRoute><AdminDashboard /></ProtectedAdminRoute>} />
      <Route path="/admin/services-cyber" element={<ProtectedAdminRoute><AdminCyberServices /></ProtectedAdminRoute>} />
      <Route path="/admin/services-cyber.php" element={<ProtectedAdminRoute><AdminCyberServices /></ProtectedAdminRoute>} />
      <Route path="/admin/cyber-practices" element={<ProtectedAdminRoute><AdminCyberPractices /></ProtectedAdminRoute>} />
      <Route path="/admin/cyber-practices.php" element={<ProtectedAdminRoute><AdminCyberPractices /></ProtectedAdminRoute>} />
      <Route path="/admin/services-investigation" element={<ProtectedAdminRoute><AdminInvestigationServices /></ProtectedAdminRoute>} />
      <Route path="/admin/services-investigation.php" element={<ProtectedAdminRoute><AdminInvestigationServices /></ProtectedAdminRoute>} />
      <Route path="/admin/investigation-threats" element={<ProtectedAdminRoute><AdminThreats /></ProtectedAdminRoute>} />
      <Route path="/admin/investigation-threats.php" element={<ProtectedAdminRoute><AdminThreats /></ProtectedAdminRoute>} />
      <Route path="/admin/threats" element={<ProtectedAdminRoute><AdminThreats /></ProtectedAdminRoute>} />
      <Route path="/admin/threats.php" element={<ProtectedAdminRoute><AdminThreats /></ProtectedAdminRoute>} />
      <Route path="/admin/testimonials" element={<ProtectedAdminRoute><AdminTestimonials /></ProtectedAdminRoute>} />
      <Route path="/admin/testimonials.php" element={<ProtectedAdminRoute><AdminTestimonials /></ProtectedAdminRoute>} />
      <Route path="/admin/clients" element={<ProtectedAdminRoute><AdminClients /></ProtectedAdminRoute>} />
      <Route path="/admin/clients.php" element={<ProtectedAdminRoute><AdminClients /></ProtectedAdminRoute>} />
      <Route path="/admin/accreditations" element={<ProtectedAdminRoute><AdminAccreditations /></ProtectedAdminRoute>} />
      <Route path="/admin/accreditations.php" element={<ProtectedAdminRoute><AdminAccreditations /></ProtectedAdminRoute>} />
      <Route path="/admin/team" element={<ProtectedAdminRoute><AdminTeam /></ProtectedAdminRoute>} />
      <Route path="/admin/team.php" element={<ProtectedAdminRoute><AdminTeam /></ProtectedAdminRoute>} />
      <Route path="/admin/faqs" element={<ProtectedAdminRoute><AdminFaqs /></ProtectedAdminRoute>} />
      <Route path="/admin/faqs.php" element={<ProtectedAdminRoute><AdminFaqs /></ProtectedAdminRoute>} />
      <Route path="/admin/legal-pages" element={<ProtectedAdminRoute><AdminLegalPages /></ProtectedAdminRoute>} />
      <Route path="/admin/legal-pages.php" element={<ProtectedAdminRoute><AdminLegalPages /></ProtectedAdminRoute>} />
      <Route path="/admin/section-visibility" element={<ProtectedAdminRoute><AdminSectionVisibility /></ProtectedAdminRoute>} />
      <Route path="/admin/section-visibility.php" element={<ProtectedAdminRoute><AdminSectionVisibility /></ProtectedAdminRoute>} />
      <Route path="/admin/settings" element={<ProtectedAdminRoute><AdminSettings /></ProtectedAdminRoute>} />
      <Route path="/admin/settings.php" element={<ProtectedAdminRoute><AdminSettings /></ProtectedAdminRoute>} />
      <Route path="/admin/profile" element={<ProtectedAdminRoute><AdminProfile /></ProtectedAdminRoute>} />
      <Route path="/admin/profile.php" element={<ProtectedAdminRoute><AdminProfile /></ProtectedAdminRoute>} />
      <Route path="/admin/seo" element={<ProtectedAdminRoute><AdminSeoManagement /></ProtectedAdminRoute>} />
      <Route path="/admin/seo.php" element={<ProtectedAdminRoute><AdminSeoManagement /></ProtectedAdminRoute>} />

      {/* Fallback / multi-segment custom slugs */}
      <Route path="*" element={<CatchAllRoute />} />
      </Routes>
      <ScrollToTopButton />
    </PageSeoProvider>
  );
}

