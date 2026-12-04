import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  buildEmergencyLogFilename,
  buildPdfFromJpegPages,
  exportEmergencyLogPdf,
  formatLocalTimestamp,
  formatTimerDuration,
  formatUtcOffset,
  getDeviceTimeZoneLabel,
  renderEmergencyLogPages,
} from './emergencyPdf';

const SAMPLE_LABELS = {
  organizationName: 'Epilepsy Foundation of Hong Kong',
  appTitle: 'EFHK Epilepsy Toolkit',
  campaignSubtitle: "Be Aware n' Be Around",
  documentTitle: 'Emergency Mode Usage Record',
  badge: 'EMERGENCY',
  exportedAtLabel: 'Exported At',
  timeZoneLabel: 'Time Zone',
  totalActionsLabel: 'Recorded Actions',
  appVersionLabel: 'App Version',
  colIndex: '#',
  colTime: 'Time (Local)',
  colAction: 'Action',
  colTimer: 'Timer',
  footerNote: "For doctor's reference only · Generated locally on device",
  pageOf: (page, total) => `Page ${page} / ${total}`,
  actionLabels: {
    timer_start: 'Start Seizure Timer',
    timer_resume: 'Resume Seizure Timer',
    timer_pause: 'Pause Seizure Timer',
    timer_reset: 'Reset Seizure Timer',
    voice_play: 'Play Voice Guide',
    voice_pause: 'Pause Voice Guide',
    record_video: 'Record Seizure Video',
    call_999: 'Call 999 Ambulance',
    timer_5min_alert: '5-Minute Seizure Warning Reached',
  },
};

// Minimal valid JPEG SOI + APP0 + EOI bytes for PDF binary assembly tests.
const MOCK_JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function createMockCanvasFactory() {
  const pagesRecorded = [];
  const createCanvas = () => {
    const drawCalls = [];
    const ctx = {
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      fillRect: vi.fn((...args) => drawCalls.push({ op: 'fillRect', args })),
      strokeRect: vi.fn((...args) => drawCalls.push({ op: 'strokeRect', args })),
      fillText: vi.fn((text, x, y) => drawCalls.push({ op: 'fillText', text: String(text), x, y })),
      drawImage: vi.fn((...args) => drawCalls.push({ op: 'drawImage', args })),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      arc: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      clip: vi.fn(),
      measureText: vi.fn((text) => ({ width: String(text).length * 11 })),
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toDataURL: vi.fn(() => `data:image/jpeg;base64,${bytesToBase64(MOCK_JPEG_BYTES)}`),
    };
    pagesRecorded.push({ canvas, ctx, drawCalls });
    return canvas;
  };
  return { createCanvas, pagesRecorded };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('device timezone & timestamp formatting', () => {
  test('formatLocalTimestamp uses local Date getters rather than UTC', () => {
    const date = new Date(2026, 11, 4, 14, 5, 9);
    expect(formatLocalTimestamp(date.getTime())).toBe('2026-12-04 14:05:09');
  });

  test('formatUtcOffset handles positive, negative, zero, and half-hour offsets accurately', () => {
    // getTimezoneOffset() returns minutes behind UTC: UTC+8 => -480, UTC-5 => +300
    expect(formatUtcOffset(-480)).toBe('UTC+08:00');
    expect(formatUtcOffset(300)).toBe('UTC-05:00');
    expect(formatUtcOffset(-330)).toBe('UTC+05:30');
    expect(formatUtcOffset(0)).toBe('UTC+00:00');
  });

  test('getDeviceTimeZoneLabel includes IANA timezone when available and always includes UTC offset', () => {
    const date = new Date(2026, 11, 4, 14, 5, 9);
    vi.spyOn(date, 'getTimezoneOffset').mockReturnValue(-480);
    const label = getDeviceTimeZoneLabel(date, 'Asia/Hong_Kong');
    expect(label).toBe('Asia/Hong_Kong (UTC+08:00)');

    const fallbackLabel = getDeviceTimeZoneLabel(date, '');
    expect(fallbackLabel).toBe('UTC+08:00');
  });

  test('buildEmergencyLogFilename uses local time components', () => {
    const date = new Date(2026, 11, 4, 9, 7, 3);
    expect(buildEmergencyLogFilename(date)).toBe('EFHK-emergency-log-20261204-090703.pdf');
  });

  test('formatTimerDuration formats MM:SS cleanly including >= 100 minutes', () => {
    expect(formatTimerDuration(0)).toBe('00:00');
    expect(formatTimerDuration(65)).toBe('01:05');
    expect(formatTimerDuration(305)).toBe('05:05');
    expect(formatTimerDuration(6005)).toBe('100:05');
  });
});

describe('buildPdfFromJpegPages (PDF-1.4 binary writer)', () => {
  test('generates a spec-compliant multi-page PDF with exact xref byte offsets and embedded JPEG streams', () => {
    const pdfBytes = buildPdfFromJpegPages(
      [
        { jpegBytes: MOCK_JPEG_BYTES, widthPx: 1240, heightPx: 1754 },
        { jpegBytes: MOCK_JPEG_BYTES, widthPx: 1240, heightPx: 1754 },
      ],
      {
        title: '緊急模式使用記錄',
        creator: 'EFHK Epilepsy Toolkit',
        createdAt: new Date(2026, 11, 4, 14, 30, 0),
      },
    );

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    const latin1 = Array.from(pdfBytes, (byte) => String.fromCharCode(byte)).join('');

    expect(latin1.startsWith('%PDF-1.4\n')).toBe(true);
    expect(latin1.endsWith('%%EOF\n')).toBe(true);
    expect(latin1).toContain('/Type /Catalog');
    expect(latin1).toContain('/Type /Pages');
    expect(latin1).toContain('/Count 2');
    expect(latin1).toContain('/Filter /DCTDecode');
    expect(latin1).toContain('/MediaBox [0 0 595.28 841.89]');
    // Non-ASCII title should be UTF-16BE hex encoded (<FEFF...>)
    expect(latin1).toContain('/Title <FEFF');

    // Verify startxref points directly to 'xref\n' and every xref entry points directly to '<n> 0 obj'
    const startXrefMatch = latin1.match(/startxref\n(\d+)\n%%EOF\n$/);
    expect(startXrefMatch).not.toBeNull();
    const xrefOffset = Number(startXrefMatch[1]);
    expect(latin1.slice(xrefOffset, xrefOffset + 5)).toBe('xref\n');

    const xrefSection = latin1.slice(xrefOffset);
    const offsetLines = xrefSection.match(/^\d{10} 00000 n $/gm);
    // 1 Catalog + 1 Pages + 2*(Page + Image + Content) + 1 Info = 9 indirect objects
    expect(offsetLines).toHaveLength(9);

    offsetLines.forEach((line, index) => {
      const byteOffset = Number(line.slice(0, 10));
      const expectedHeader = `${index + 1} 0 obj\n`;
      expect(latin1.slice(byteOffset, byteOffset + expectedHeader.length)).toBe(expectedHeader);
    });
  });
});

describe('renderEmergencyLogPages and exportEmergencyLogPdf', () => {
  test('renders app identity header, device timezone metadata, and activity table rows onto A4 canvas pages', () => {
    const { createCanvas, pagesRecorded } = createMockCanvasFactory();
    const t0 = new Date(2026, 11, 4, 14, 10, 0).getTime();
    const t1 = new Date(2026, 11, 4, 14, 15, 0).getTime();
    const t2 = new Date(2026, 11, 4, 14, 15, 10).getTime();
    const entries = [
      { id: 1, actionType: 'timer_start', timestampMs: t0, elapsedSeconds: 0 },
      { id: 2, actionType: 'timer_5min_alert', timestampMs: t1, elapsedSeconds: 300 },
      { id: 3, actionType: 'call_999', timestampMs: t2, elapsedSeconds: 310 },
    ];

    const mockLogo = { complete: true, naturalWidth: 192, naturalHeight: 192 };

    const pages = renderEmergencyLogPages({
      entries,
      labels: SAMPLE_LABELS,
      locale: 'en',
      exportedAt: new Date(2026, 11, 4, 14, 11, 0),
      timeZoneId: 'Asia/Hong_Kong',
      appVersion: 'v0.6.15',
      logoImage: mockLogo,
      createCanvas,
    });

    expect(pages).toHaveLength(1);
    expect(pages[0].widthPx).toBe(1240);
    expect(pages[0].heightPx).toBe(1754);
    expect(pages[0].jpegBytes).toEqual(MOCK_JPEG_BYTES);

    const rendered = pagesRecorded.filter((p) => p.drawCalls.length > 0);
    expect(rendered).toHaveLength(1);
    expect(rendered[0].ctx.drawImage).toHaveBeenCalledWith(mockLogo, expect.any(Number), expect.any(Number), 90, 90);
    const texts = rendered[0].drawCalls
      .filter((c) => c.op === 'fillText')
      .map((c) => c.text);

    expect(texts).toContain('Epilepsy Foundation of Hong Kong');
    expect(texts.some((txt) => txt.includes('EFHK Epilepsy Toolkit'))).toBe(true);
    expect(texts).toContain('Emergency Mode Usage Record');
    expect(texts.some((txt) => txt.includes('Asia/Hong_Kong'))).toBe(true);
    expect(texts).toContain('2026-12-04 14:10:00');
    expect(texts).toContain('Start Seizure Timer');
    expect(texts).toContain('00:00');
    expect(texts).toContain('2026-12-04 14:15:00');
    expect(texts).toContain('5-Minute Seizure Warning Reached');
    expect(texts).toContain('05:00');
    expect(texts).toContain('2026-12-04 14:15:10');
    expect(texts).toContain('Call 999 Ambulance');
    expect(texts).toContain('05:10');
    expect(texts).toContain('Page 1 / 1');
    // Releases canvas backing store after export to stay within mobile memory budgets.
    expect(rendered[0].canvas.width).toBe(0);
    expect(rendered[0].canvas.height).toBe(0);
  });

  test('paginates long activity logs across multiple pages and repeats the app header and table header on page 2', () => {
    const { createCanvas, pagesRecorded } = createMockCanvasFactory();
    const baseMs = new Date(2026, 11, 4, 14, 0, 0).getTime();
    const entries = Array.from({ length: 30 }, (_, index) => ({
      id: index + 1,
      actionType: index % 2 === 0 ? 'timer_start' : 'timer_pause',
      timestampMs: baseMs + index * 5000,
      elapsedSeconds: index * 5,
    }));

    const pages = renderEmergencyLogPages({
      entries,
      labels: SAMPLE_LABELS,
      locale: 'en',
      exportedAt: new Date(2026, 11, 4, 14, 10, 0),
      timeZoneId: 'Asia/Hong_Kong',
      appVersion: 'v0.6.15',
      createCanvas,
    });

    expect(pages.length).toBeGreaterThanOrEqual(2);
    const rendered = pagesRecorded.filter((p) => p.drawCalls.length > 0);
    expect(rendered).toHaveLength(pages.length);
    const page2Texts = rendered[1].drawCalls
      .filter((c) => c.op === 'fillText')
      .map((c) => c.text);

    // App identity header + table header repeated on page 2
    expect(page2Texts).toContain('Epilepsy Foundation of Hong Kong');
    expect(page2Texts).toContain('Emergency Mode Usage Record');
    expect(page2Texts).toContain('Action');
    expect(page2Texts).toContain(`Page 2 / ${pages.length}`);
  });

  test('exportEmergencyLogPdf triggers an application/pdf Blob download and defers URL revocation', () => {
    vi.useFakeTimers();
    const { createCanvas } = createMockCanvasFactory();
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:emergency-log-pdf');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    let capturedAnchor = null;
    const origAppend = document.body.appendChild.bind(document.body);
    vi.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      if (node.tagName === 'A') capturedAnchor = node;
      return origAppend(node);
    });

    const result = exportEmergencyLogPdf({
      entries: [{ id: 1, actionType: 'timer_start', timestampMs: new Date(2026, 11, 4, 14, 15, 0).getTime(), elapsedSeconds: 0 }],
      labels: SAMPLE_LABELS,
      locale: 'en',
      exportedAt: new Date(2026, 11, 4, 14, 15, 30),
      timeZoneId: 'Asia/Hong_Kong',
      appVersion: 'v0.6.15',
      createCanvas,
    });

    expect(result.filename).toBe('EFHK-emergency-log-20261204-141530.pdf');
    expect(result.pageCount).toBe(1);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blobArg = createObjectURL.mock.calls[0][0];
    expect(blobArg).toBeInstanceOf(Blob);
    expect(blobArg.type).toBe('application/pdf');

    expect(capturedAnchor).not.toBeNull();
    expect(capturedAnchor.getAttribute('download')).toBe('EFHK-emergency-log-20261204-141530.pdf');
    expect(capturedAnchor.getAttribute('href')).toBe('blob:emergency-log-pdf');
    expect(anchorClick).toHaveBeenCalledTimes(1);

    // Must NOT revoke synchronously (breaks Safari/Firefox downloads)
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:emergency-log-pdf');
    vi.useRealTimers();
  });
});
