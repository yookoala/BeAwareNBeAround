import { expect, test } from '@playwright/test';
import { mockPlaylistPlayer } from './mock-playlist-player.js';

const languageStates = [
  {
    selector: '繁體',
    brandTitle: '腦癎錦囊',
    action: '守 守候計時',
    panelHeading: '如何安裝至手機',
    loadingStatus: '載入中…',
    educationStatus: '播放教育步驟 1...',
    closeButtonName: '關閉',
  },
  {
    selector: '简体',
    brandTitle: '癫痫锦囊',
    action: '守 守候计时',
    panelHeading: '如何安装至手机',
    loadingStatus: '加载中…',
    educationStatus: '播放教育步骤 1...',
    closeButtonName: '关闭',
  },
  {
    selector: 'EN',
    brandTitle: 'EFHK Epilepsy Toolkit',
    action: 'C Calmly',
    panelHeading: 'How to Install',
    loadingStatus: 'Loading…',
    educationStatus: 'Playing education step 1...',
    closeButtonName: 'Close',
  },
];

for (const language of languageStates) {
  test(`renders localized education content and status for ${language.selector}`, async ({ page }) => {
    // The deterministic media stand-in keeps the phase assertions reproducible:
    // the playing status arrives when the test reports the media event, not
    // when a fixture recording happens to decode.
    const media = await mockPlaylistPlayer(page);
    await page.goto('/');

    await page.getByRole('button', { name: '語言' }).click();
    await page.getByRole('menuitem', { name: language.selector, exact: true }).click();
    await expect(page.locator('.app-header .app-header-title')).toHaveText(language.brandTitle);
    await expect(page.locator('.app-header .app-header-home-link')).toHaveAttribute('href', './');
    const headerFitsSingleRow = await page.evaluate(() => {
      const header = document.querySelector('.app-header');
      const logo = document.querySelector('.app-header-logo');
      const title = document.querySelector('.app-header-title');
      const toggle = document.querySelector('.lang-menu-toggle');
      const headerRect = header.getBoundingClientRect();
      const logoRect = logo.getBoundingClientRect();
      const titleRect = title.getBoundingClientRect();
      const toggleRect = toggle.getBoundingClientRect();
      return (
        document.documentElement.scrollWidth <= window.innerWidth
        && Math.abs((logoRect.top + logoRect.height / 2) - (toggleRect.top + toggleRect.height / 2)) <= 6
        && titleRect.right <= toggleRect.left
        && headerRect.top === 0
      );
    });
    expect(headerFitsSingleRow).toBe(true);
    await page.locator('.setup-guide').click();
    await expect(page).toHaveURL(/\/guide\/setup$/);
    await expect(page.getByRole('heading', { name: language.panelHeading })).toBeVisible();
    await page.locator('.subview-back-btn').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.status')).toHaveCount(0);
    await page.getByRole('button', { name: language.action, exact: true }).click();
    await expect(page.locator('.guide-title-loading')).toHaveClass(/is-loading/);
    await media.fire('playing');
    await expect(page.getByRole('button', { name: language.action, exact: true })).toHaveClass(/playing/);
  });
}

test('opens the setup, what-is, and FAQ sub-views and returns to landing via Back', async ({ page }) => {
  await page.goto('/');

  for (const [selector, urlPattern] of [
    ['.setup-guide', /\/guide\/setup$/],
    ['.what-is-guide', /\/guide\/what-is$/],
    ['.faq-guide', /\/guide\/faq$/],
  ]) {
    await page.locator(selector).click();
    await expect(page).toHaveURL(urlPattern);
    await expect(page.locator('.guide-subview-card')).toBeVisible();
    await page.locator('.subview-back-btn').click();
    await expect(page).toHaveURL(/\/$/);
  }
});

test('includes generated PWA assets', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest/);
  await expect(page.getByRole('heading', { name: "Be Aware n' Be Around" })).toBeVisible();
});
