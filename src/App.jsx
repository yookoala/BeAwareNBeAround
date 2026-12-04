import { useEffect, useRef, useState } from 'react';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { activateLocale, i18n } from './i18n/setup';
import { getInstallId } from './services/install';
import { flushPendingPwaReload, setPwaReloadGuard } from './services/pwa';
import { useAutoHideChrome } from './hooks/useAutoHideChrome';
import { useClickCounter } from './hooks/useClickCounter';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import ConfirmDialog from './components/ConfirmDialog';
import FirstAidPage from './pages/FirstAidPage';
import GuideSubViewPage from './pages/GuideSubViewPage';
import ResourcePage from './pages/ResourcePage';
import ResourceSocialPage from './pages/ResourceSocialPage';
import ResourceCoursesPage from './pages/ResourceCoursesPage';
import ResourceLegalPage from './pages/ResourceLegalPage';
import EmergencyPage from './pages/EmergencyPage';
import { resolveRouterBasename } from './utils/routerBase';
import { resolveLandingUrl, resolveVisitTarget } from './utils/counterUrl';

// App shell (release/v1): owns the shared chrome (header + 3-tab bottom nav),
// the route table, and cross-route state. The visit counter is hoisted here so
// the mount-time visit POST fires once per app load, not once per tab switch.
export function AppRoutes() {
  useLingui();
  const navigate = useNavigate();
  const { pathname, key: locationKey } = useLocation();
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const isEmergency = normalizedPath === '/emergency';
  // Resource and guide sub-views render their own SubViewLayout top bar.
  const isSubView = normalizedPath.startsWith('/resource/')
    || normalizedPath.startsWith('/guide/');
  const chromeHidden = useAutoHideChrome();
  const [emergencyQuitOpen, setEmergencyQuitOpen] = useState(false);

  useEffect(() => {
    setPwaReloadGuard(() => isEmergency);
    if (!isEmergency) {
      flushPendingPwaReload();
    }
    return () => setPwaReloadGuard(() => false);
  }, [isEmergency]);

  // Canonical installation URL and normalized entry subpath captured once at
  // app load so direct sub-route or query-string entries still read/write the
  // landing click counter while recording which subpath was visited.
  const [targetUrl] = useState(() => resolveLandingUrl());
  const [visitTarget] = useState(() => resolveVisitTarget(pathname));
  const [language, setLanguage] = useState(() => i18n.locale);
  const counter = useClickCounter({
    endpointUrl: import.meta.env.VITE_VISIT_COUNTER_URL,
    targetUrl,
    installId: getInstallId(),
    visitTarget,
  });

  // If the initial click-count GET failed (e.g. opened /resource while offline),
  // retry once when transitioning back onto the landing view.
  const prevPathRef = useRef(normalizedPath);
  const { retryIfErrored } = counter;
  useEffect(() => {
    const prevPath = prevPathRef.current;
    prevPathRef.current = normalizedPath;
    if (prevPath !== '/' && normalizedPath === '/') {
      retryIfErrored();
    }
  }, [normalizedPath, retryIfErrored]);

  function changeLanguage(nextLanguage) {
    activateLocale(nextLanguage);
    setLanguage(nextLanguage);
  }

  function navigateHome() {
    navigate('/');
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleQuitEmergency() {
    setEmergencyQuitOpen(false);
    if (locationKey !== 'default') {
      navigate(-1);
      return;
    }
    navigate('/');
  }

  return (
    <main>
      {!isSubView && (
        <AppHeader
          language={language}
          onLanguageChange={changeLanguage}
          onNavigateHome={navigateHome}
          hidden={!isEmergency && chromeHidden}
          emergencyMode={isEmergency}
          onBack={isEmergency ? () => setEmergencyQuitOpen(true) : undefined}
        />
      )}
      <Routes>
        <Route path="/" element={<FirstAidPage counter={counter} language={language} />} />
        <Route path="/guide/setup" element={<GuideSubViewPage variant="setup" />} />
        <Route path="/guide/what-is" element={<GuideSubViewPage variant="what-is" />} />
        <Route path="/guide/faq" element={<GuideSubViewPage variant="faq" />} />
        <Route path="/resource" element={<ResourcePage />} />
        <Route path="/resource/social" element={<ResourceSocialPage />} />
        <Route path="/resource/courses" element={<ResourceCoursesPage />} />
        <Route
          path="/resource/privacy"
          element={<ResourceLegalPage variant="privacy" language={language} onLanguageChange={changeLanguage} />}
        />
        <Route
          path="/resource/terms"
          element={<ResourceLegalPage variant="terms" language={language} onLanguageChange={changeLanguage} />}
        />
        <Route path="/emergency" element={<EmergencyPage language={language} />} />
      </Routes>
      {!isEmergency && <BottomNav hidden={chromeHidden} />}
      {isEmergency && emergencyQuitOpen && (
        <ConfirmDialog
          id="emergency-quit-dialog"
          title={t({ id: 'emergency.quitTitle', message: 'Quit Emergency Mode?' })}
          prompt={t({ id: 'emergency.quitPrompt', message: 'Leaving Emergency Mode will stop the seizure timer and voice guide.' })}
          cancelLabel={t({ id: 'emergency.quitCancel', message: 'Cancel' })}
          confirmLabel={t({ id: 'emergency.quitConfirm', message: 'Quit' })}
          onCancel={() => setEmergencyQuitOpen(false)}
          onConfirm={handleQuitEmergency}
        />
      )}
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={resolveRouterBasename()}>
      <AppRoutes />
    </BrowserRouter>
  );
}
