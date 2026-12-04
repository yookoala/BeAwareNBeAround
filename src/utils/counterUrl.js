import { resolveRouterBasename } from './routerBase';

export const KNOWN_VISIT_ROUTES = new Set([
  '/',
  '/guide/setup',
  '/guide/what-is',
  '/guide/faq',
  '/resource',
  '/resource/social',
  '/resource/courses',
  '/resource/privacy',
  '/resource/terms',
  '/emergency',
]);

/**
 * Resolves the canonical installation landing URL (origin + base path with
 * trailing slash, stripping in-app subpaths, query strings, and hashes) so
 * simple-counter hashes every route of this deployment to the same url_hash.
 */
export function resolveLandingUrl(
  origin = typeof window !== 'undefined' ? window.location.origin : '',
  baseUrl = import.meta.env.BASE_URL,
) {
  if (!origin || origin === 'null') {
    return '';
  }
  const basename = resolveRouterBasename(baseUrl);
  const landingPath = basename === '/' ? '/' : `${basename}/`;
  return `${origin}${landingPath}`;
}

/**
 * Normalizes a router pathname for mount-time visit action_target tracking,
 * clamping unknown paths to '/unknown' to bound count-table cardinality.
 */
export function resolveVisitTarget(pathname) {
  if (!pathname || pathname === '/') {
    return '/';
  }
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return KNOWN_VISIT_ROUTES.has(normalized) ? normalized : '/unknown';
}
