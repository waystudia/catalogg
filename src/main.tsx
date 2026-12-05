import { ExactBackProvider } from './shared/ExactBackNavigation';
import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { CatalogLoadingScreen } from './shared/CatalogLoadingScreen';
import { LegalSurface } from './shared/LegalSurface';
import {
  CatalogAdminRoute,
  PwaHomeRoute,
  PwaResumeTracker,
  RestaurantPublicRoute,
  RestaurantRouteRedirect
} from './PwaRoutes';
import { resolveSupabaseBrowserUrl } from './shared/supabaseBrowserUrl';
import './app/styles.css';
import './features/dish-editor/styles.css';

// Keep the configured public API endpoint in the entry bundle.  Production's
// immutable-release guard verifies this before switching `current`, preventing
// a build made without the Supabase environment from reaching users.
const productionApiEndpoint = resolveSupabaseBrowserUrl(import.meta.env.VITE_SUPABASE_URL, window.location.origin) ?? '';

if (productionApiEndpoint) {
  document.documentElement.dataset.wayyaamApi = productionApiEndpoint;
}

const ClientPlatformApp = lazy(() =>
  import('./pages/client-platform/ClientPlatformApp').then((module) => ({ default: module.ClientPlatformApp }))
);
const DriverApp = lazy(() =>
  import('./pages/driver/DriverApp').then((module) => ({ default: module.DriverApp }))
);
const LoginPage = lazy(() =>
  import('./pages/login/LoginPage').then((module) => ({ default: module.LoginPage }))
);
const OwnerEmailLoginPage = lazy(() =>
  import('./pages/login/OwnerEmailLoginPage').then((module) => ({ default: module.OwnerEmailLoginPage }))
);
const PlatformAdminApp = lazy(() =>
  import('./pages/platform-admin/PlatformAdminApp').then((module) => ({ default: module.PlatformAdminApp }))
);
const PrivacyPage = lazy(() =>
  import('./pages/privacy/PrivacyPage').then((module) => ({ default: module.PrivacyPage }))
);
const PaymentsPage = lazy(() =>
  import('./pages/payments/PaymentsPage').then((module) => ({ default: module.PaymentsPage }))
);
const ScannerPage = lazy(() =>
  import('./pages/scanner/ScannerPage').then((module) => ({ default: module.ScannerPage }))
);
const RestaurantActivationPage = lazy(() =>
  import('./features/restaurant-activation/RestaurantActivationPage').then((module) => ({
    default: module.RestaurantActivationPage
  }))
);
const PartnerDemoPage = lazy(() => import('./features/partner-registration-preview/PartnerDemoPage').then((module) => ({ default: module.PartnerDemoPage })));
const PartnerRegistrationPreview = lazy(() =>
  import('./features/partner-registration-preview/PartnerRegistrationPreview').then((module) => ({
    default: module.PartnerRegistrationPreview
  }))
);

const restoreGitHubPagesRedirect = () => {
  try {
    const redirect = window.sessionStorage.getItem('catalogg:redirect');
    if (!redirect) return;

    window.sessionStorage.removeItem('catalogg:redirect');
    const normalizedBase = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;
    const nextPath = `${normalizedBase.replace(/\/$/, '')}${redirect}`;
    window.history.replaceState(null, '', nextPath);
  } catch {
    // Session storage can be unavailable in strict/private browser modes.
  }
};

restoreGitHubPagesRedirect();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <HashRouter>
      <ExactBackProvider>
      <PwaResumeTracker />
      <Suspense fallback={<CatalogLoadingScreen />}>
        <Routes>
          <Route path="/" element={<PwaHomeRoute />} />
          <Route path="/city" element={<ClientPlatformApp />} />
          <Route path="/categories" element={<ClientPlatformApp />} />
          <Route path="/restaurants" element={<ClientPlatformApp />} />
          <Route path="/cart" element={<ClientPlatformApp />} />
          <Route path="/notifications" element={<ClientPlatformApp />} />
          <Route path="/pages/:pageSlug" element={<ClientPlatformApp />} />
          <Route path="/profile/*" element={<ClientPlatformApp />} />
          <Route path="/r/:slug/*" element={<RestaurantRouteRedirect />} />
          <Route path="/login" element={<LoginPage key="login" />} />
          <Route path="/register" element={<LoginPage key="register" />} />
          <Route path="/owner-login" element={<OwnerEmailLoginPage />} />
          <Route path="/partner-demo" element={<PartnerDemoPage />} />
          <Route path="/registration-preview" element={<PartnerRegistrationPreview />} />
          <Route path="/restaurant/activation" element={<RestaurantActivationPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/scanner" element={<ScannerPage />} />
          <Route path="/:slug/scanner" element={<ScannerPage />} />
          <Route path="/admin/catalogs/:slug" element={<CatalogAdminRoute />} />
          <Route path="/admin/payments" element={<PaymentsPage />} />
          <Route path="/admin/*" element={<PlatformAdminApp />} />
          <Route path="/driver/*" element={<DriverApp />} />
          <Route path="/:slug/*" element={<RestaurantPublicRoute />} />
          <Route path="/:slug" element={<RestaurantPublicRoute />} />
        </Routes>
        <LegalSurface />
      </Suspense>
    </ExactBackProvider>
    </HashRouter>
  </React.StrictMode>
);
