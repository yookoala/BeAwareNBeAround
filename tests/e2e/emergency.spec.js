import { expect, test } from '@playwright/test';
import { mockCounterRoute } from './mock-counter.js';

test('3-tab bottom nav fits cleanly at 320px and 375px and navigates to /emergency', async ({ page }) => {
  mockCounterRoute(page, { initialTotal: 12544 });

  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/');

    const geometry = await page.evaluate(() => {
      const nav = document.querySelector('.bottom-nav');
      const tabs = [...nav.querySelectorAll('.bottom-nav-tab')];
      const navRect = nav.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        navRight: navRect.right,
        tabs: tabs.map((tab) => {
          const r = tab.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, href: tab.getAttribute('href') };
        }),
      };
    });

    expect(geometry.scrollWidth).toBeLessThanOrEqual(width);
    expect(geometry.tabs).toHaveLength(3);
    expect(geometry.tabs[2].href).toBe('/emergency');
    for (const tab of geometry.tabs) {
      expect(tab.left).toBeGreaterThanOrEqual(0);
      expect(tab.right).toBeLessThanOrEqual(geometry.navRight + 1);
      expect(Math.abs(tab.top - geometry.tabs[0].top)).toBeLessThanOrEqual(1);
    }
  }

  await page.getByRole('link', { name: '緊急' }).click();
  await expect(page).toHaveURL(/\/emergency$/);
  await expect(page.locator('.bottom-nav')).toHaveCount(0);
});

test('direct /emergency load hides bottom nav and guards exit with Back confirmation dialog', async ({ page }) => {
  mockCounterRoute(page, { initialTotal: 12544 });
  await page.setViewportSize({ width: 375, height: 812 });

  const response = await page.goto('/emergency');
  expect(response.status()).toBe(200);
  await expect(page.locator('.bottom-nav')).toHaveCount(0);
  await expect(page.getByText('緊急模式')).toBeVisible();

  await page.getByRole('button', { name: '返回' }).click();
  const dialog = page.getByRole('dialog', { name: '退出緊急模式？' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: '取消' })).toBeFocused();

  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/emergency$/);

  await page.getByRole('button', { name: '返回' }).click();
  await page.getByRole('button', { name: '退出' }).click();
  await expect(page.getByRole('heading', { name: "Be Aware n' Be Around" })).toBeVisible();
  await expect(page.locator('.bottom-nav')).toBeVisible();
});

test('timer, tiles, 5-minute alert, video preview modal, tel:999, and English 375px header layout work', async ({ page }) => {
  mockCounterRoute(page, { initialTotal: 12544 });
  await page.clock.install({ time: new Date('2026-12-02T10:00:00Z') });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/emergency');

  await page.getByRole('button', { name: '語言' }).click();
  await page.getByRole('menuitem', { name: 'EN', exact: true }).click();
  await expect(page.locator('.emergency-loop-header')).toHaveCount(0);
  await expect(page.locator('.emergency-playback-bar')).toBeVisible();

  const barBounds = await page.evaluate(() => {
    const bar = document.querySelector('.emergency-playback-bar').getBoundingClientRect();
    const children = [...document.querySelectorAll('.emergency-playback-bar > *')].map((el) => el.getBoundingClientRect());
    return {
      barRight: bar.right,
      scrollWidth: document.documentElement.scrollWidth,
      allInside: children.every((r) => r.left >= bar.left - 1 && r.right <= bar.right + 1),
    };
  });
  expect(barBounds.scrollWidth).toBeLessThanOrEqual(375);
  expect(barBounds.allInside).toBe(true);

  await page.getByRole('button', { name: /Start Seizure Timer/ }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect(page.locator('.emergency-pb-loop-dot')).toBeVisible();
  await page.clock.runFor(305000);
  await expect(page.locator('.emergency-timer-display')).toHaveText('05:05');
  await expect(page.locator('body')).toHaveClass(/is-alert-5min/);
  await expect(page.getByText('🚨 OVER 5 MINUTES — EMERGENCY')).toBeVisible();

  await expect(page.getByRole('link', { name: /CALL 999 AMBULANCE/ })).toHaveAttribute('href', 'tel:999');

  await page.locator('input[type="file"]').setInputFiles({
    name: 'seizure.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('mock-mp4'),
  });
  const videoDialog = page.getByRole('dialog', { name: '📹 Seizure Video Recorded' });
  await expect(videoDialog).toBeVisible();
  await expect(videoDialog.getByRole('link', { name: 'Save Video' })).toHaveAttribute('download', /^EFHK-seizure-\d{8}-\d{4}\.mp4$/);
  await videoDialog.getByRole('button', { name: 'Back' }).click();
  await expect(videoDialog).toHaveCount(0);
});

async function readDownloadBytes(download) {
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

test.describe('emergency usage record PDF export in device local timezone', () => {
  test.use({ timezoneId: 'Asia/Hong_Kong' });

  test('shows Export button below Call 999 after actions, fits 320px/375px, and exports a real PDF in local timezone', async ({ page }) => {
    mockCounterRoute(page, { initialTotal: 12544 });
    // 10:00:00Z = 18:00:00 in Asia/Hong_Kong (UTC+08:00)
    await page.clock.install({ time: new Date('2026-12-02T10:00:00Z') });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/emergency');

    await expect(page.locator('.emergency-btn-export')).toHaveCount(0);

    await page.getByRole('button', { name: /開始發作計時/ }).click();
    // Advance past 5 minutes so the 5-minute warning milestone is also recorded in the log.
    await page.clock.runFor(305000);
    await expect(page.getByText('🚨 超過 5 分鐘緊急警告')).toBeVisible();
    await page.getByRole('button', { name: /暫停計時/ }).click();
    await page.getByRole('button', { name: '播放', exact: true }).click();
    await page.getByRole('button', { name: '暫停', exact: true }).click();
    await page.getByRole('button', { name: '重設' }).click();

    const exportBtn = page.getByRole('button', { name: /匯出使用記錄/ });
    await expect(exportBtn).toBeVisible();

    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 812 });
      const layout = await page.evaluate(() => {
        const callRect = document.querySelector('.emergency-btn-call-999').getBoundingClientRect();
        const exportRect = document.querySelector('.emergency-btn-export').getBoundingClientRect();
        return {
          scrollWidth: document.documentElement.scrollWidth,
          exportBelowCall: exportRect.top >= callRect.bottom - 1,
          exportRight: exportRect.right,
        };
      });
      expect(layout.scrollWidth).toBeLessThanOrEqual(width);
      expect(layout.exportBelowCall).toBe(true);
      expect(layout.exportRight).toBeLessThanOrEqual(width + 1);
    }

    const downloadPromise = page.waitForEvent('download');
    await exportBtn.click();
    const download = await downloadPromise;

    // Local device time in Asia/Hong_Kong is ~18:05:xx, NOT 10:05:xx UTC.
    expect(download.suggestedFilename()).toMatch(/^EFHK-emergency-log-20261202-1805\d{2}\.pdf$/);

    const pdfBuf = await readDownloadBytes(download);
    const pdfLatin1 = pdfBuf.toString('latin1');
    expect(pdfBuf.length).toBeGreaterThan(10000);
    expect(pdfLatin1.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdfLatin1.endsWith('%%EOF\n')).toBe(true);
    expect(pdfLatin1).toContain('/Filter /DCTDecode');
    expect(pdfLatin1).toContain('/Count 1');
    expect(pdfLatin1).toMatch(/\/CreationDate \(D:202612021805\d{2}\+08'00'\)/);
  });

  test('Back leaving dialog offers Export PDF & Quit and Quit without Exporting after actions', async ({ page }) => {
    mockCounterRoute(page, { initialTotal: 12544 });
    await page.clock.install({ time: new Date('2026-12-02T10:00:00Z') });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/emergency');

    await page.getByRole('button', { name: /開始發作計時/ }).click();
    await page.getByRole('button', { name: '返回' }).click();

    const dialog = page.getByRole('dialog', { name: '退出緊急模式？' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/供醫生參考/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: '取消' })).toBeFocused();

    const dialogFits = await page.evaluate(() => {
      const el = document.querySelector('#emergency-quit-dialog');
      const rect = el.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= window.innerWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth;
    });
    expect(dialogFits).toBe(true);

    // Cancel keeps user on /emergency
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/emergency$/);

    // Export PDF & Quit downloads PDF and navigates away
    await page.getByRole('button', { name: '返回' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: '匯出 PDF 並退出' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^EFHK-emergency-log-20261202-18\d{4}\.pdf$/);
    const pdfBuf = await readDownloadBytes(download);
    expect(pdfBuf.toString('latin1').startsWith('%PDF-1.4\n')).toBe(true);

    await expect(page.getByRole('heading', { name: "Be Aware n' Be Around" })).toBeVisible();
    await expect(page.locator('.bottom-nav')).toBeVisible();

    // Re-enter /emergency, take action, choose Quit without Exporting -> no download
    await page.getByRole('link', { name: '緊急' }).click();
    await expect(page).toHaveURL(/\/emergency$/);
    await page.getByRole('button', { name: /開始發作計時/ }).click();

    let unexpectedDownload = false;
    page.on('download', () => { unexpectedDownload = true; });
    await page.getByRole('button', { name: '返回' }).click();
    await page.getByRole('button', { name: '不匯出並退出' }).click();
    await expect(page.getByRole('heading', { name: "Be Aware n' Be Around" })).toBeVisible();
    expect(unexpectedDownload).toBe(false);
  });
});
