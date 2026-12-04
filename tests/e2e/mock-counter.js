export const COUNTER_ORIGIN = 'https://epilepsy.org.hk';
export const COUNTER_PATHNAME = '/counter/';

function canonicalizeCounterUrl(rawUrl) {
  if (!rawUrl || !rawUrl.trim()) {
    return 'global';
  }
  const trimmed = rawUrl.trim();
  const hasScheme = trimmed.includes('://');
  const parsed = new URL(hasScheme ? trimmed : `http://${trimmed}`);
  const entries = [...parsed.searchParams.entries()].sort(
    ([k1, v1], [k2, v2]) => (k1 < k2 ? -1 : k1 > k2 ? 1 : v1 < v2 ? -1 : v1 > v2 ? 1 : 0),
  );
  const query = entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  const schemePrefix = hasScheme ? `${parsed.protocol}//` : '';
  const defaultPort = (parsed.protocol === 'http:' && parsed.port === '80')
    || (parsed.protocol === 'https:' && parsed.port === '443');
  const portSuffix = parsed.port && !defaultPort ? `:${parsed.port}` : '';
  return `${schemePrefix}${parsed.hostname.toLowerCase()}${portSuffix}${parsed.pathname}${query ? `?${query}` : ''}`;
}

/**
 * Registers a Playwright route that mocks the counter endpoint with
 * per-URL in-memory state mirroring simple-counter's TrackerUtils canonicalization:
 *   - OPTIONS  -> 204 preflight with the CORS headers the browser needs
 *   - GET      -> 200 {status, metrics} for the requested canonicalized `url`
 *                 (seeded with `initialTotal` ONLY for `${origin}${landingPath}`)
 *   - POST with body.action === 'click' -> increments the count for `body.url`
 *   - POST without action (the mount visit) -> 200 {status} (no click increment)
 *   - POST with a missing or unparseable body -> 400 {status: 'error'}
 *
 * Every fulfilled response carries the CORS headers required for the
 * app's cross-origin `credentials: 'include'` fetches: when the request
 * carries an Origin header it is echoed (a `*` origin is invalid for
 * credentialed requests) plus `access-control-allow-credentials: true`.
 *
 * @param {import('@playwright/test').Page} page
 * @param {{initialTotal?: number, initialUnique?: number|null, landingPath?: string, failNextGetCount?: number}} [options]
 * @returns {{requests: Array<{method: string, url: string, body: object|null}>, state: (url?: string) => {total: number, unique: number}}}
 */
export function mockCounterRoute(
  page,
  { initialTotal = 0, initialUnique = null, landingPath = '/', failNextGetCount = 0 } = {},
) {
  const countsByUrl = new Map();
  let landingKey = null;
  let remainingGetFailures = failNextGetCount;
  const requests = [];

  const ensureLandingSeeded = (origin) => {
    if (!landingKey && origin) {
      landingKey = canonicalizeCounterUrl(`${origin}${landingPath}`);
      if (!countsByUrl.has(landingKey)) {
        countsByUrl.set(landingKey, {
          total: initialTotal,
          unique: initialUnique ?? initialTotal,
        });
      }
    }
  };

  const isCounterRequest = (url) => url.origin === COUNTER_ORIGIN && url.pathname === COUNTER_PATHNAME;

  page.route(isCounterRequest, async (route) => {
    const request = route.request();
    const method = request.method().toUpperCase();
    const origin = request.headers()['origin'];
    const corsHeaders = origin
      ? {
          'access-control-allow-origin': origin,
          'access-control-allow-credentials': 'true',
        }
      : {};

    if (method === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          ...corsHeaders,
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'Content-Type',
        },
      });
      return;
    }

    ensureLandingSeeded(origin);

    let body = null;
    if (method === 'POST') {
      const raw = request.postData();
      if (raw) {
        try {
          body = JSON.parse(raw);
        } catch {
          requests.push({ method, url: request.url(), body: { raw } });
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            headers: corsHeaders,
            body: JSON.stringify({ status: 'error' }),
          });
          return;
        }
        requests.push({ method, url: request.url(), body });
      }
    } else if (method === 'GET') {
      requests.push({ method, url: request.url(), body: null });
    }

    if (method === 'GET') {
      if (remainingGetFailures > 0) {
        remainingGetFailures -= 1;
        await route.abort('failed');
        return;
      }
      const targetParam = new URL(request.url()).searchParams.get('url') ?? '';
      const key = canonicalizeCounterUrl(targetParam);
      const bucket = countsByUrl.get(key) ?? { total: 0, unique: 0 };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({ status: 'success', metrics: { total_views: bucket.total, unique_views: bucket.unique } }),
      });
      return;
    }

    if (method === 'POST' && body) {
      const key = canonicalizeCounterUrl(body.url ?? '');
      if (body.action === 'click') {
        const current = countsByUrl.get(key) ?? { total: 0, unique: 0 };
        const next = { total: current.total + 1, unique: current.unique + 1 };
        countsByUrl.set(key, next);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify({ status: 'success', metrics: { total_views: next.total, unique_views: next.unique } }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({ status: 'success' }),
      });
      return;
    }

    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      headers: corsHeaders,
      body: JSON.stringify({ status: 'error' }),
    });
  });

  return {
    requests,
    state: (url) => {
      if (url) {
        return countsByUrl.get(canonicalizeCounterUrl(url)) ?? { total: 0, unique: 0 };
      }
      if (landingKey && countsByUrl.has(landingKey)) {
        return countsByUrl.get(landingKey);
      }
      return { total: initialTotal, unique: initialUnique ?? initialTotal };
    },
  };
}
