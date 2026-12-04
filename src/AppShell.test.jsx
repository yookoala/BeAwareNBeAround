import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { I18nProvider } from '@lingui/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { AppRoutes } from './App';
import { resolveRouterBasename } from './utils/routerBase';
import { activateLocale, i18n } from './i18n/setup';
import * as emergencyPdf from './utils/emergencyPdf';

afterEach(() => {
  vi.restoreAllMocks();
});

function canonicalizeCounterUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  const entries = [...parsed.searchParams.entries()].sort(
    ([k1, v1], [k2, v2]) => (k1 < k2 ? -1 : k1 > k2 ? 1 : v1 < v2 ? -1 : v1 > v2 ? 1 : 0),
  );
  const query = entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  return `${parsed.origin.toLowerCase()}${parsed.pathname}${query ? `?${query}` : ''}`;
}

function stubCounter(initialTotal = 12544, { failNextGetCount = 0 } = {}) {
  const landingKey = canonicalizeCounterUrl(`${window.location.origin}/`);
  const totalsByUrl = new Map([[landingKey, initialTotal]]);
  const requests = [];
  let remainingGetFailures = failNextGetCount;
  const stub = vi.fn(async (input, init = {}) => {
    const url = String(input);
    const method = (init.method || 'GET').toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    requests.push({ url, method, body });
    if (method === 'GET') {
      if (remainingGetFailures > 0) {
        remainingGetFailures -= 1;
        throw new TypeError('Failed to fetch');
      }
      const target = new URL(url).searchParams.get('url') ?? '';
      const key = target ? canonicalizeCounterUrl(target) : '';
      const total = totalsByUrl.get(key) ?? 0;
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'success', metrics: { total_views: total, unique_views: total } }),
      };
    }
    const key = body?.url ? canonicalizeCounterUrl(body.url) : '';
    if (method === 'POST' && body && body.action === 'click') {
      const next = (totalsByUrl.get(key) ?? 0) + 1;
      totalsByUrl.set(key, next);
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'success', metrics: { total_views: next, unique_views: next } }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ status: 'success' }),
    };
  });
  vi.stubGlobal('fetch', stub);
  return { requests };
}

function NavHarness() {
  const navigate = useNavigate();
  return (
    <div>
      <button onClick={() => navigate('/other')}>go-other</button>
      <button onClick={() => navigate('/')}>go-home</button>
    </div>
  );
}

function renderShell(initialEntries = ['/'], { harness = false, failNextGetCount = 0 } = {}) {
  const initialPath = initialEntries[0] ?? '/';
  window.history.replaceState(null, '', initialPath);
  const counter = stubCounter(12544, { failNextGetCount });
  activateLocale('zh-HK');
  return {
    counter,
    ...render(
      <I18nProvider i18n={i18n}>
        <MemoryRouter initialEntries={initialEntries}>
          {harness && <NavHarness />}
          <AppRoutes />
        </MemoryRouter>
      </I18nProvider>,
    ),
  };
}

const visitPosts = (requests) =>
  requests.filter((request) => request.method === 'POST' && request.body && request.body.log && !request.body.action);

test('renders the first-aid page at the / route', async () => {
  renderShell(['/']);

  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();
});

test('logs exactly one visit POST per app load across route changes', async () => {
  const { counter } = renderShell(['/'], { harness: true });

  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();
  expect(visitPosts(counter.requests)).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'go-other' }));
  expect(screen.queryByRole('heading', { name: "Be Aware n' Be Around" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'go-home' }));
  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();

  expect(visitPosts(counter.requests)).toHaveLength(1);
});

test('renders the 3-tab bottom nav without a Diary tab and marks the active tab', async () => {
  renderShell(['/']);

  const firstAidTab = await screen.findByRole('link', { name: '指南' });
  const resourceTab = screen.getByRole('link', { name: '資源' });
  const emergencyTab = screen.getByRole('link', { name: '緊急' });
  expect(screen.queryByRole('link', { name: '日記' })).not.toBeInTheDocument();
  expect(firstAidTab).toHaveAttribute('aria-current', 'page');
  expect(resourceTab).not.toHaveAttribute('aria-current');
  expect(emergencyTab).not.toHaveAttribute('aria-current');
  expect(resourceTab).toHaveAttribute('href', '/resource');
  expect(emergencyTab).toHaveAttribute('href', '/emergency');
  const firstAidIcon = firstAidTab.querySelector('svg');
  expect(firstAidIcon).toBeInTheDocument();
  expect(firstAidIcon).toHaveAttribute('stroke-width', '2');
  expect(firstAidIcon.querySelector('path[d="M12 7v14"]')).toBeInTheDocument();
  expect(firstAidIcon.querySelector('path[d="M6 8h2"]')).toBeInTheDocument();
  expect(firstAidIcon.querySelector('path[d="M16 8h2"]')).toBeInTheDocument();
  expect(firstAidIcon.querySelector('path[d="M12 4v16"]')).toBeNull();
  expect(resourceTab.querySelector('svg')).toBeInTheDocument();
  expect(emergencyTab.querySelector('svg')).toBeInTheDocument();
});

test('localizes the 3 bottom tab labels when the app language changes', async () => {
  renderShell(['/']);

  fireEvent.click(screen.getByRole('button', { name: '語言' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '简体' }));
  expect(screen.getByRole('link', { name: '指南' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '资源' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '紧急' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: '日记' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '语言' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'EN' }));
  expect(screen.getByRole('link', { name: 'First Aid' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Resource' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Emergency' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Diary' })).not.toBeInTheDocument();
});

test('auto-hides the header and bottom nav on downward scroll, closes any open language menu, and reveals them after scrolling up at least 5vh', async () => {
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true, writable: true });
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true });
  renderShell(['/']);

  const header = await screen.findByRole('banner');
  const bottomNav = screen.getByRole('navigation');
  expect(header).not.toHaveClass('is-hidden');
  expect(bottomNav).not.toHaveClass('is-hidden');

  fireEvent.click(screen.getByRole('button', { name: '語言' }));
  expect(screen.getByRole('menuitem', { name: 'EN' })).toBeInTheDocument();

  window.scrollY = 150;
  fireEvent.scroll(window);

  expect(header).toHaveClass('is-hidden');
  expect(bottomNav).toHaveClass('is-hidden');
  expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();

  window.scrollY = 130;
  fireEvent.scroll(window);
  expect(header).toHaveClass('is-hidden');
  expect(bottomNav).toHaveClass('is-hidden');

  window.scrollY = 110;
  fireEvent.scroll(window);
  expect(header).not.toHaveClass('is-hidden');
  expect(bottomNav).not.toHaveClass('is-hidden');
  expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
});

test('emergency mode hides the bottom nav, keeps the header pinned, and confirms before quitting via Back', async () => {
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true, writable: true });
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true });
  const { container, counter } = renderShell(['/']);

  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: '緊急' }));

  expect(container.querySelector('.bottom-nav')).toBeNull();
  const header = screen.getByRole('banner');
  expect(screen.getByText('緊急模式')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '返回' })).toBeInTheDocument();

  window.scrollY = 200;
  fireEvent.scroll(window);
  expect(header).not.toHaveClass('is-hidden');

  fireEvent.click(screen.getByRole('button', { name: '返回' }));
  const dialog = screen.getByRole('dialog', { name: '退出緊急模式？' });
  expect(dialog).toBeInTheDocument();
  expect(screen.getByText('離開緊急模式將停止發作計時器及語音指引。')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '取消' })).toHaveFocus();

  fireEvent.click(screen.getByRole('button', { name: '取消' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('緊急模式')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '返回' }));
  fireEvent.click(screen.getByRole('button', { name: '退出' }));
  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();
  expect(container.querySelector('.bottom-nav')).not.toBeNull();
  expect(visitPosts(counter.requests)).toHaveLength(1);
});

test('quitting emergency mode when opened directly falls back to /', async () => {
  renderShell(['/emergency']);

  fireEvent.click(await screen.findByRole('button', { name: '返回' }));
  fireEvent.click(screen.getByRole('button', { name: '退出' }));
  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();
});

test('emergency Back button offers PDF export for doctor reference after actions and exports on Export PDF & Quit', async () => {
  const exportSpy = vi.spyOn(emergencyPdf, 'exportEmergencyLogPdf').mockReturnValue({
    filename: 'EFHK-emergency-log-20261204-142000.pdf',
    pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
  });

  renderShell(['/emergency']);

  fireEvent.click(await screen.findByRole('button', { name: /開始發作計時/ }));
  fireEvent.click(screen.getByRole('button', { name: '返回' }));

  const dialog = screen.getByRole('dialog', { name: '退出緊急模式？' });
  expect(dialog).toBeInTheDocument();
  expect(screen.getByText('離開緊急模式將停止發作計時器及語音指引。是否需要將本次使用記錄匯出為 PDF，以供醫生參考？')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '取消' })).toHaveFocus();
  expect(screen.getByRole('button', { name: '不匯出並退出' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '匯出 PDF 並退出' }));
  expect(exportSpy).toHaveBeenCalledTimes(1);
  expect(exportSpy.mock.calls[0][0].entries).toHaveLength(1);
  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();
});

test('resolveRouterBasename defaults to "/" and normalizes subfolder base paths', () => {
  expect(resolveRouterBasename(undefined)).toBe('/');
  expect(resolveRouterBasename('')).toBe('/');
  expect(resolveRouterBasename('/')).toBe('/');
  expect(resolveRouterBasename('./')).toBe('/');
  expect(resolveRouterBasename('/BeAwareNBeAround/')).toBe('/BeAwareNBeAround');
  expect(resolveRouterBasename('BeAwareNBeAround/')).toBe('/BeAwareNBeAround');
  expect(resolveRouterBasename('/BeAwareNBeAround')).toBe('/BeAwareNBeAround');
});

test('entering directly on /resource and navigating to First Aid loads the landing click count and records clicks against /', async () => {
  const { counter } = renderShell(['/resource']);
  const landingUrl = `${window.location.origin}/`;

  expect(await screen.findByRole('heading', { name: '香港腦癇基金會 資源中心' })).toBeInTheDocument();

  const visits = visitPosts(counter.requests);
  expect(visits).toHaveLength(1);
  expect(visits[0].body.url).toBe(landingUrl);
  expect(visits[0].body.action_target).toBe('/resource');

  fireEvent.click(screen.getByRole('link', { name: '指南' }));

  expect(await screen.findByRole('heading', { name: "Be Aware n' Be Around" })).toBeInTheDocument();
  expect(await screen.findByText('12,544')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '守 守候計時', exact: true }));
  expect(await screen.findByText('12,545')).toBeInTheDocument();

  const clickPosts = counter.requests.filter((r) => r.method === 'POST' && r.body?.action === 'click');
  expect(clickPosts).toHaveLength(1);
  expect(clickPosts[0].body.url).toBe(landingUrl);
  expect(clickPosts[0].body.action_target).toBe('1');
  expect(visitPosts(counter.requests)).toHaveLength(1);
});

test('entering directly with query parameters still queries the canonical landing URL', async () => {
  const { counter } = renderShell(['/?lang=en']);
  const landingUrl = `${window.location.origin}/`;

  expect(await screen.findByText('12,544')).toBeInTheDocument();

  const getReq = counter.requests.find((r) => r.method === 'GET');
  expect(new URL(getReq.url).searchParams.get('url')).toBe(landingUrl);

  const visits = visitPosts(counter.requests);
  expect(visits).toHaveLength(1);
  expect(visits[0].body.url).toBe(landingUrl);
  expect(visits[0].body.action_target).toBe('/');
});

test('retries a failed initial GET once upon navigating from /resource to First Aid and never loops when still offline', async () => {
  const { counter } = renderShell(['/resource'], { failNextGetCount: 1 });
  expect(await screen.findByRole('heading', { name: '香港腦癇基金會 資源中心' })).toBeInTheDocument();

  const getCountBeforeNav = counter.requests.filter((r) => r.method === 'GET').length;
  expect(getCountBeforeNav).toBe(1);

  fireEvent.click(screen.getByRole('link', { name: '指南' }));
  expect(await screen.findByText('12,544')).toBeInTheDocument();
  expect(counter.requests.filter((r) => r.method === 'GET')).toHaveLength(2);
  expect(visitPosts(counter.requests)).toHaveLength(1);
});

test('does not loop retries when navigating to First Aid while still offline', async () => {
  const { counter } = renderShell(['/resource'], { failNextGetCount: 10 });
  expect(await screen.findByRole('heading', { name: '香港腦癇基金會 資源中心' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('link', { name: '指南' }));
  expect(await screen.findByText('Unavailable')).toBeInTheDocument();

  // Wait a tick to ensure no extra retry GETs fire.
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(counter.requests.filter((r) => r.method === 'GET')).toHaveLength(2);
});
