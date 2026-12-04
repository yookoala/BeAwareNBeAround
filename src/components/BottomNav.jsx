import { NavLink, useLocation } from 'react-router-dom';
import { t } from '@lingui/core/macro';

// Fixed bottom tab bar for release/v1: First Aid (/ + /guide/*), Resource (/resource*),
// and Emergency (/emergency). NavLink provides aria-current="page" on the active tab.
export function BottomNav({ hidden = false }) {
  const { pathname } = useLocation();
  const isFirstAidSection = pathname === '/' || pathname.startsWith('/guide/');

  return (
    <nav className={`bottom-nav${hidden ? ' is-hidden' : ''}`} aria-label={t({ id: 'nav.ariaLabel', message: 'Primary navigation' })}>
      <NavLink
        to="/"
        end
        className={({ isActive }) => `bottom-nav-tab${isActive || isFirstAidSection ? ' active' : ''}`}
        aria-current={isFirstAidSection ? 'page' : undefined}
      >
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 7v14" /><path d="M16 12h2" /><path d="M16 8h2" /><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" /><path d="M6 12h2" /><path d="M6 8h2" /></svg>
        <span>{t({ id: 'nav.firstAid', message: 'First Aid' })}</span>
      </NavLink>
      <NavLink to="/resource" className="bottom-nav-tab">
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>
        <span>{t({ id: 'nav.resource', message: 'Resource' })}</span>
      </NavLink>
      <NavLink to="/emergency" className="bottom-nav-tab bottom-nav-tab--emergency">
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>
        <span>{t({ id: 'nav.emergency', message: 'Emergency' })}</span>
      </NavLink>
    </nav>
  );
}
