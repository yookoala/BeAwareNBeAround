import { expect, test } from '@playwright/test';
import { mockCounterRoute } from './mock-counter.js';

test('switches between First Aid, Resource, and Emergency via the 3-tab bottom bar without a Diary tab', async ({ page }) => {
  mockCounterRoute(page, { initialTotal: 12544 });
  await page.goto('/');

  await expect(page.locator('.bottom-nav .bottom-nav-tab')).toHaveCount(3);
  await expect(page.getByRole('link', { name: '日記' })).toHaveCount(0);

  const resourceTab = page.getByRole('link', { name: '資源' });
  await expect(resourceTab).toBeVisible();
  await resourceTab.click();
  await expect(page.getByRole('heading', { name: '香港腦癇基金會 資源中心' })).toBeVisible();
  await expect(resourceTab).toHaveAttribute('aria-current', 'page');

  await page.getByRole('link', { name: '指南' }).click();
  await expect(page.getByRole('heading', { name: "Be Aware n' Be Around" })).toBeVisible();
  await expect(page.getByRole('link', { name: '指南' })).toHaveAttribute('aria-current', 'page');
});

test('keeps first-aid content clear of the fixed bottom bar', async ({ page }) => {
  mockCounterRoute(page, { initialTotal: 12544 });
  await page.goto('/');

  const bar = page.locator('.bottom-nav');
  await expect(bar).toBeVisible();
  const barBox = await bar.boundingBox();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const footerAfter = await page.locator('.footer-linktree').boundingBox();
  expect(footerAfter.y + footerAfter.height).toBeLessThan(barBox.y + 1);
});

test('loads every release/v1 static route directly with HTTP 200', async ({ page }) => {
  mockCounterRoute(page, { initialTotal: 12544 });
  for (const [route, heading] of [
    ['/guide/setup', '安裝及使用指南'],
    ['/guide/what-is', '什麼是「守、望、相、助」'],
    ['/guide/faq', '常見問題 (FAQ)'],
    ['/resource', '香港腦癇基金會 資源中心'],
    ['/resource/social', '社交媒體'],
    ['/resource/courses', '網上課程'],
    ['/resource/privacy', '應用程式私隱政策'],
    ['/resource/terms', '應用程式使用條款'],
    ['/emergency', '緊急模式'],
  ]) {
    const response = await page.goto(route);
    expect(response.status()).toBe(200);
    await expect(page.getByText(heading).first()).toBeVisible();
  }
});

test('auto-hides header and bottom bar on downward scroll and reveals them after scrolling up at least 5vh', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  mockCounterRoute(page, { initialTotal: 12544 });
  await page.goto('/');

  const header = page.locator('.app-header');
  const bottomNav = page.locator('.bottom-nav');
  await expect(header).not.toHaveClass(/is-hidden/);
  await expect(bottomNav).not.toHaveClass(/is-hidden/);

  await page.evaluate(() => window.scrollTo(0, 200));
  await expect(header).toHaveClass(/is-hidden/);
  await expect(bottomNav).toHaveClass(/is-hidden/);

  await page.evaluate(() => window.scrollTo(0, 185));
  await expect(header).toHaveClass(/is-hidden/);
  await expect(bottomNav).toHaveClass(/is-hidden/);

  await page.evaluate(() => window.scrollTo(0, 165));
  await expect(header).not.toHaveClass(/is-hidden/);
  await expect(bottomNav).not.toHaveClass(/is-hidden/);
});
