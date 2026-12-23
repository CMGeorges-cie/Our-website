import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/sonner";
import { useEffect, lazy, Suspense } from "react";
import { ThemeProvider } from "@/components/ThemeProvider";

// Pages
const HomePage = lazy(() => import("@/pages/HomePage"));
const ServicesPage = lazy(() => import("@/pages/ServicesPage"));
const RenovationPage = lazy(() => import("@/pages/RenovationPage"));
const EntretienPage = lazy(() => import("@/pages/EntretienPage"));
const ClimatiseursPage = lazy(() => import("@/pages/ClimatiseursPage"));
const PaymentPage = lazy(() => import("@/pages/PaymentPage"));
const PaymentSuccessPage = lazy(() => import("@/pages/PaymentSuccessPage"));
const PaymentCancelPage = lazy(() => import("@/pages/PaymentCancelPage"));
const PublicInvoicePaymentPage = lazy(() => import("@/pages/PublicInvoicePaymentPage"));
const MobilierPage = lazy(() => import("@/pages/MobilierPage"));
const DecorationPage = lazy(() => import("@/pages/DecorationPage"));
const MursAccentPage = lazy(() => import("@/pages/MursAccentPage"));
const PortfolioPage = lazy(() => import("@/pages/PortfolioPage"));
const ForgotPasswordPage = lazy(() => import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));
const AdminProfile = lazy(() => import("@/pages/admin/AdminProfile"));
const AdminSiteSettings = lazy(() => import("@/pages/admin/AdminSiteSettings"));
// Mobile management PWA
import MobileLayout from "@/mobile/MobileLayout";
const MLogin = lazy(() => import("@/mobile/pages/MLogin"));
const MDashboard = lazy(() => import("@/mobile/pages/MDashboard"));
const MLeads = lazy(() => import("@/mobile/pages/MLeads"));
const MLeadDetail = lazy(() => import("@/mobile/pages/MLeadDetail"));
const MQuoteCreate = lazy(() => import("@/mobile/pages/MQuoteCreate"));
const MQuotes = lazy(() => import("@/mobile/pages/MQuotes"));
const MQuoteDetail = lazy(() => import("@/mobile/pages/MQuoteDetail"));
const MClients = lazy(() => import("@/mobile/pages/MClients"));
const MClientDetail = lazy(() => import("@/mobile/pages/MClientDetail"));
const MProjects = lazy(() => import("@/mobile/pages/MProjects"));
const MProjectDetail = lazy(() => import("@/mobile/pages/MProjectDetail"));
const MInvoices = lazy(() => import("@/mobile/pages/MInvoices"));
const MInvoiceCreate = lazy(() => import("@/mobile/pages/MInvoiceCreate"));
const MInvoiceDetail = lazy(() => import("@/mobile/pages/MInvoiceDetail"));
const MRevenue = lazy(() => import("@/mobile/pages/MRevenue"));
const MNotifications = lazy(() => import("@/mobile/pages/MNotifications"));
const MProfile = lazy(() => import("@/mobile/pages/MProfile"));
const MMore = lazy(() => import("@/mobile/pages/MMore"));
const MAgenda = lazy(() => import("@/mobile/pages/MAgenda"));
const AdminAgenda = lazy(() => import("@/pages/admin/AdminAgenda"));
const AdminPlans = lazy(() => import("@/pages/admin/AdminPlans"));
const SoumissionPage = lazy(() => import("@/pages/SoumissionPage"));
const ContactPage = lazy(() => import("@/pages/ContactPage"));
const FAQPage = lazy(() => import("@/pages/FAQPage"));
const PrivacyPage = lazy(() => import("@/pages/PrivacyPage"));
const TermsPage = lazy(() => import("@/pages/TermsPage"));
const GarantiePage = lazy(() => import("@/pages/GarantiePage"));
const AboutPage = lazy(() => import("@/pages/AboutPage"));
const SEOCityPage = lazy(() => import("@/pages/SEOCityPage"));
const BlogPage = lazy(() => import("@/pages/BlogPage"));
const BlogPostPage = lazy(() => import("@/pages/BlogPostPage"));
const ClientPortalPage = lazy(() => import("@/pages/ClientPortalPage"));

// Admin Pages
const AdminLogin = lazy(() => import("@/pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const AdminLeads = lazy(() => import("@/pages/admin/AdminLeads"));
const AdminLeadDetail = lazy(() => import("@/pages/admin/AdminLeadDetail"));
const AdminQuoteView = lazy(() => import("@/pages/admin/AdminQuoteView"));
const AdminClients = lazy(() => import("@/pages/admin/AdminClients"));
const AdminInvoices = lazy(() => import("@/pages/admin/AdminInvoices"));
const AdminInvoiceDetail = lazy(() => import("@/pages/admin/AdminInvoiceDetail"));
const AdminProjects = lazy(() => import("@/pages/admin/AdminProjects"));
const AdminProjectDetail = lazy(() => import("@/pages/admin/AdminProjectDetail"));
const AdminRevenue = lazy(() => import("@/pages/admin/AdminRevenue"));

const AdminClientDetail = lazy(() => import("@/pages/admin/AdminClientDetail"));
const AdminBlog = lazy(() => import("@/pages/admin/AdminBlog"));
const AdminDiscounts = lazy(() => import("@/pages/admin/AdminDiscounts"));
const AdminPricing = lazy(() => import("@/pages/admin/AdminPricing"));
const AdminPolicies = lazy(() => import("@/pages/admin/AdminPolicies"));
const AdminUsers = lazy(() => import("@/pages/admin/AdminUsers"));
const AdminNotifications = lazy(() => import("@/pages/admin/AdminNotifications"));
const AdminCatalog = lazy(() => import("@/pages/admin/AdminCatalog"));
const AdminPortfolio = lazy(() => import("@/pages/admin/AdminPortfolio"));
const AdminSocial = lazy(() => import("@/pages/admin/AdminSocial"));

// Client Portal
const ClientLogin = lazy(() => import("@/pages/client/ClientLogin"));
const ClientDashboard = lazy(() => import("@/pages/client/ClientDashboard"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const PublicSignaturePage = lazy(() => import("@/pages/PublicSignaturePage"));

// Layout
import PublicLayout from "@/components/layout/PublicLayout";
import AdminLayout from "@/components/layout/AdminLayout";
import RouteTitle from "@/components/RouteTitle";

// Analytics initialization
const initAnalytics = () => {
  const GA4_ID = process.env.REACT_APP_GA4_ID;
  const META_PIXEL_ID = process.env.REACT_APP_META_PIXEL_ID;

  // Google Analytics 4
  if (GA4_ID) {
    const script1 = document.createElement('script');
    script1.async = true;
    script1.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`;
    document.head.appendChild(script1);

    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', GA4_ID, {
      page_title: document.title,
      page_location: window.location.href
    });
  }

  // Meta Pixel
  if (META_PIXEL_ID) {
    !function(f,b,e,v,n,t,s) {
      if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};
      if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
      n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t,s)
    }(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');
    
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  }
};

// Track page views
export const trackPageView = (path, title) => {
  if (window.gtag) {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title
    });
  }
  if (window.fbq) {
    window.fbq('track', 'PageView');
  }
};

// Track events
export const trackEvent = (eventName, params = {}) => {
  if (window.gtag) {
    window.gtag('event', eventName, params);
  }
  if (window.fbq) {
    window.fbq('track', eventName, params);
  }
};

// Track lead submission
export const trackLeadSubmission = (serviceType) => {
  trackEvent('generate_lead', { service_type: serviceType });
  if (window.fbq) {
    window.fbq('track', 'Lead', { content_category: serviceType });
  }
};

function App() {
  useEffect(() => {
    initAnalytics();
  }, []);

  return (
    <HelmetProvider>
    <ThemeProvider defaultTheme="dark">
      <div className="App">
        <BrowserRouter>
          <RouteTitle />
          <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center"><span className="text-[#d4af37] font-semibold animate-pulse">Chargement…</span></div>}>
          <Routes>
            {/* Public Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/services/renovation" element={<RenovationPage />} />
              <Route path="/services/entretien" element={<EntretienPage />} />
              <Route path="/services/climatiseurs" element={<ClimatiseursPage />} />
              <Route path="/services/tv-tech" element={<Navigate to="/services/mobilier" replace />} />
              <Route path="/services/mobilier" element={<MobilierPage />} />
              <Route path="/mobilier" element={<MobilierPage />} />
              <Route path="/services/decoration" element={<DecorationPage />} />
              <Route path="/decoration" element={<DecorationPage />} />
              <Route path="/services/murs-accent" element={<MursAccentPage />} />
              <Route path="/murs-accent" element={<MursAccentPage />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/soumission" element={<SoumissionPage />} />
              <Route path="/paiement" element={<PaymentPage />} />
              <Route path="/paiement/succes" element={<PaymentSuccessPage />} />
              <Route path="/paiement/annule" element={<PaymentCancelPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/faq" element={<FAQPage />} />
              <Route path="/confidentialite" element={<PrivacyPage />} />
              <Route path="/conditions" element={<TermsPage />} />
              <Route path="/garantie" element={<GarantiePage />} />
              <Route path="/a-propos" element={<AboutPage />} />
              
              {/* Blog */}
              <Route path="/blog" element={<BlogPage />} />
              <Route path="/blog/:slug" element={<BlogPostPage />} />
              
              {/* SEO City Pages - Dynamic */}
              <Route path="/services/:city" element={<SEOCityPage />} />
              
              {/* SEO City Pages - Static for better SEO */}
              <Route path="/services-peinture-montreal" element={<SEOCityPage city="montreal" />} />
              <Route path="/services-peinture-longueuil" element={<SEOCityPage city="longueuil" />} />
              <Route path="/services-peinture-brossard" element={<SEOCityPage city="brossard" />} />
              <Route path="/services-peinture-laval" element={<SEOCityPage city="laval" />} />
              <Route path="/services-saint-laurent" element={<SEOCityPage city="ville-saint-laurent" />} />
            </Route>
            
            {/* Public Signature Page (DocuSign style - no layout) */}
            <Route path="/sign/:type/:token" element={<PublicSignaturePage />} />
            
            {/* Public tokenized invoice payment (no login) */}
            <Route path="/facture/payer/:token" element={<PublicInvoicePaymentPage />} />
            
            {/* Client Portal - No layout */}
            <Route path="/portail-client" element={<ClientPortalPage />} />
            
            {/* Unified Login Page */}
            <Route path="/connexion" element={<LoginPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Password reset flow (public) */}
            <Route path="/mot-de-passe-oublie" element={<ForgotPasswordPage />} />
            <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
            
            {/* Client Portal - New */}
            <Route path="/client/login" element={<ClientLogin />} />
            <Route path="/client/register" element={<ClientLogin />} />
            <Route path="/client/dashboard" element={<ClientDashboard />} />
            <Route path="/client/projects" element={<ClientDashboard />} />
            <Route path="/client/invoices" element={<ClientDashboard />} />
            
            {/* Admin Routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/leads" element={<AdminLeads />} />
              <Route path="/admin/leads/:id" element={<AdminLeadDetail />} />
              <Route path="/admin/quotes/:id" element={<AdminQuoteView />} />
              <Route path="/admin/clients" element={<AdminClients />} />
              <Route path="/admin/clients/:id" element={<AdminClientDetail />} />
              <Route path="/admin/invoices" element={<AdminInvoices />} />
              <Route path="/admin/invoices/:id" element={<AdminInvoiceDetail />} />
              <Route path="/admin/projects" element={<AdminProjects />} />
              <Route path="/admin/projects/:id" element={<AdminProjectDetail />} />
              <Route path="/admin/revenue" element={<AdminRevenue />} />
              <Route path="/admin/blog" element={<AdminBlog />} />
              <Route path="/admin/discounts" element={<AdminDiscounts />} />
              <Route path="/admin/pricing" element={<AdminPricing />} />
              <Route path="/admin/policies" element={<AdminPolicies />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/notifications" element={<AdminNotifications />} />
              <Route path="/admin/catalog" element={<AdminCatalog />} />
              <Route path="/admin/portfolio" element={<AdminPortfolio />} />
              <Route path="/admin/social" element={<AdminSocial />} />
              <Route path="/admin/profile" element={<AdminProfile />} />
              <Route path="/admin/site-settings" element={<AdminSiteSettings />} />
              <Route path="/admin/agenda" element={<AdminAgenda />} />
              <Route path="/admin/plans" element={<AdminPlans />} />
            </Route>

            {/* Mobile management PWA */}
            <Route path="/m/login" element={<MLogin />} />
            <Route path="/m" element={<MobileLayout />}>
              <Route index element={<MDashboard />} />
              <Route path="leads" element={<MLeads />} />
              <Route path="leads/:id" element={<MLeadDetail />} />
              <Route path="leads/:id/quote" element={<MQuoteCreate />} />
              <Route path="quotes" element={<MQuotes />} />
              <Route path="quotes/:id" element={<MQuoteDetail />} />
              <Route path="clients" element={<MClients />} />
              <Route path="clients/:id" element={<MClientDetail />} />
              <Route path="projects" element={<MProjects />} />
              <Route path="projects/:id" element={<MProjectDetail />} />
              <Route path="invoices" element={<MInvoices />} />
              <Route path="invoices/new" element={<MInvoiceCreate />} />
              <Route path="invoices/:id" element={<MInvoiceDetail />} />
              <Route path="revenue" element={<MRevenue />} />
              <Route path="notifications" element={<MNotifications />} />
              <Route path="profile" element={<MProfile />} />
              <Route path="plus" element={<MMore />} />
              <Route path="agenda" element={<MAgenda />} />
            </Route>
          </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster position="top-right" richColors mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 3.5rem)', left: '1rem', right: '1rem' }} />
      </div>
    </ThemeProvider>
    </HelmetProvider>
  );
}

export default App;
