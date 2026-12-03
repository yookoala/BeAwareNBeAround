import { useState } from 'react';
import { useLingui } from '@lingui/react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { activateLocale, i18n } from './i18n/setup';
import { getInstallId } from './services/install';
import { useAutoHideChrome } from './hooks/useAutoHideChrome';
import { useClickCounter } from './hooks/useClickCounter';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import FirstAidPage from './pages/FirstAidPage';
import GuideSubViewPage from './pages/GuideSubViewPage';
import { resolveRouterBasename } from './utils/routerBase';

// App shell (release/v1): owns the shared chrome (header + 3-tab bottom nav),
// the route table, and cross-route state. The visit counter is hoisted here so
// the mount-time visit POST fires once per app load, not once per tab switch.
export function AppRoutes() {
  useLingui();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const isEmergency = normalizedPath === '/emergency';
  // Resource and guide sub-views render their own SubViewLayout top bar.
  const isSubView = normalizedPath.startsWith('/resource/')
    || normalizedPath.startsWith('/guide/');
  const chromeHidden = useAutoHideChrome();
  // Captured once at app load so tab switches never change the tracked URL.
  const [targetUrl] = useState(() => window.location.href);
  const [language, setLanguage] = useState(() => i18n.locale);
  const counter = useClickCounter({
    endpointUrl: import.meta.env.VITE_VISIT_COUNTER_URL,
    targetUrl,
    installId: getInstallId(),
  });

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

  return (
    <main>
      {!isSubView && (
        <AppHeader
          language={language}
          onLanguageChange={changeLanguage}
          onNavigateHome={navigateHome}
          hidden={!isEmergency && chromeHidden}
          emergencyMode={isEmergency}
        />
      )}
      <Routes>
        <Route path="/" element={<FirstAidPage counter={counter} language={language} />} />
        <Route path="/guide/setup" element={<GuideSubViewPage variant="setup" />} />
        <Route path="/guide/what-is" element={<GuideSubViewPage variant="what-is" />} />
        <Route path="/guide/faq" element={<GuideSubViewPage variant="faq" />} />
      </Routes>
      {!isEmergency && <BottomNav hidden={chromeHidden} />}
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
