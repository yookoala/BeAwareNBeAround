import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { I18nProvider } from '@lingui/react';
import { activateLocale, i18n } from '../i18n/setup';
import * as emergencyPdf from '../utils/emergencyPdf';
import EmergencyPage from './EmergencyPage';

function renderEmergency(locale = 'zh-HK', props = {}) {
  activateLocale(locale);
  return render(
    <I18nProvider i18n={i18n}>
      <EmergencyPage language={locale} {...props} />
    </I18nProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

test('renders all three emergency zones with bottom playback bar, 1x4 tiles, timer, record button, and tel:999 CTA', () => {
  const { container } = renderEmergency('zh-HK');

  expect(document.body).toHaveClass('page-emergency');
  expect(container.querySelector('.emergency-loop-header')).toBeNull();
  expect(container.querySelector('.emergency-playback-bar')).not.toBeNull();
  expect(screen.getByRole('button', { name: '播放' })).toBeInTheDocument();
  expect(screen.getByRole('slider', { name: '播放位置' })).toBeDisabled();
  const loopBtn = screen.getByRole('button', { name: '循環播放' });
  expect(loopBtn).toHaveAttribute('aria-pressed', 'false');
  expect(loopBtn.querySelector('.emergency-pb-loop-dot')).toBeNull();

  expect(screen.getByRole('button', { name: /守 守候計時/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /望 望清環境/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /相 相助側臥/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /助 適時求助/ })).toBeInTheDocument();
  expect(screen.getByText('00:00')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /開始發作計時/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /錄影發作過程（可供醫生參考）/ })).toBeInTheDocument();

  const callLink = screen.getByRole('link', { name: /立即致電 999/ });
  expect(callLink).toHaveAttribute('href', 'tel:999');
});

test('starting the timer always enables loop and starts playing from Track 1; pausing stops both and reset clears state', () => {
  renderEmergency('zh-HK');

  // Even if user tapped step 3 first, starting timer turns loop ON and starts from Track 1.
  fireEvent.click(screen.getByRole('button', { name: /相 相助側臥/ }));
  expect(window.MockAudioInstances[0].src).toContain('resources/track3-zh-HK.mp3');

  fireEvent.click(screen.getByRole('button', { name: /開始發作計時/ }));
  expect(screen.getByRole('button', { name: /暫停計時/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '暫停' })).toBeInTheDocument();
  const loopBtn = screen.getByRole('button', { name: '循環播放' });
  expect(loopBtn).toHaveAttribute('aria-pressed', 'true');
  expect(loopBtn.querySelector('.emergency-pb-loop-dot')).not.toBeNull();
  expect(window.MockAudioInstances[0].src).toContain('resources/track1-zh-HK.mp3');

  act(() => { vi.advanceTimersByTime(65000); });
  expect(screen.getByText('01:05')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /暫停計時/ }));
  expect(screen.getByRole('button', { name: /繼續計時/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '播放' })).toBeInTheDocument();
  expect(loopBtn).toHaveAttribute('aria-pressed', 'false');
  expect(loopBtn.querySelector('.emergency-pb-loop-dot')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: '重設' }));
  expect(screen.getByText('00:00')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /開始發作計時/ })).toBeInTheDocument();
});

test('playback bar toggles play/pause, seeks current audio via slider, and toggles loop dot', () => {
  renderEmergency('en');

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  const audio = window.MockAudioInstances[0];
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  expect(audio.src).toContain('resources/track1-en.mp3');

  act(() => {
    audio.duration = 20;
    audio.emit('durationchange');
    audio.currentTime = 5;
    audio.emit('timeupdate');
  });

  const slider = screen.getByRole('slider', { name: 'Playback position' });
  expect(slider).not.toBeDisabled();
  expect(slider.style.getPropertyValue('--progress')).toBe('25%');

  fireEvent.change(slider, { target: { value: '10' } });
  expect(audio.currentTime).toBe(10);
  expect(slider.style.getPropertyValue('--progress')).toBe('50%');

  const loopBtn = screen.getByRole('button', { name: 'Toggle loop' });
  fireEvent.click(loopBtn);
  expect(loopBtn).toHaveAttribute('aria-pressed', 'true');
  expect(loopBtn.querySelector('.emergency-pb-loop-dot')).not.toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  expect(loopBtn).toHaveAttribute('aria-pressed', 'true');
});

test('tapping a tile highlights it, updates the live prompt, and plays the corresponding track', () => {
  renderEmergency('en');

  const areaTile = screen.getByRole('button', { name: /A Area/ });
  fireEvent.click(areaTile);

  expect(areaTile).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Step 2: A — Area Clear')).toBeInTheDocument();
  expect(window.MockAudioInstances[0].src).toContain('resources/track2-en.mp3');
});

test('triggers 5-minute alert styling, warning banner, and Track 4 loop at 05:00', () => {
  renderEmergency('zh-HK');

  fireEvent.click(screen.getByRole('button', { name: /開始發作計時/ }));
  const audio = window.MockAudioInstances[0];

  vi.setSystemTime(new Date('2026-12-02T10:05:02Z'));
  act(() => { vi.advanceTimersByTime(500); });

  expect(document.body).toHaveClass('is-alert-5min');
  expect(screen.getByText('05:02')).toBeInTheDocument();
  expect(screen.getByText('🚨 超過 5 分鐘緊急警告')).toBeInTheDocument();

  act(() => { audio.emit('ended'); });
  act(() => { vi.advanceTimersByTime(4000); });
  expect(audio.src).toContain('resources/track4-zh-HK.mp3');
});

test('video recording starts timer silently if idle, opens preview modal on capture, and revokes URL on cleanup', () => {
  const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:captured-seizure');
  const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

  const { container, unmount } = renderEmergency('zh-HK');

  fireEvent.click(screen.getByRole('button', { name: /錄影發作過程/ }));
  expect(screen.getByRole('button', { name: /暫停計時/ })).toBeInTheDocument();

  const fileInput = container.querySelector('input[type="file"]');
  const mockFile = new File(['abc'], 'seizure.mp4', { type: 'video/mp4' });
  fireEvent.change(fileInput, { target: { files: [mockFile] } });

  expect(createObjectURL).toHaveBeenCalledWith(mockFile);
  expect(screen.getByRole('dialog', { name: '📹 已錄製發作影片' })).toHaveAttribute('open');

  fireEvent.click(screen.getByRole('button', { name: '返回急救' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  unmount();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:captured-seizure');
});

test('export usage record button stays hidden initially and appears below Call 999 after any tracked action, preserving log across reset', () => {
  const exportSpy = vi.spyOn(emergencyPdf, 'exportEmergencyLogPdf').mockReturnValue({
    filename: 'EFHK-emergency-log-20261202-180000.pdf',
    pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
  });

  const { container } = renderEmergency('en');

  // Initially hidden; untracked controls (tile tap, loop toggle) do not reveal it.
  expect(screen.queryByRole('button', { name: /Export Usage Record/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /A Area/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Toggle loop' }));
  expect(screen.queryByRole('button', { name: /Export Usage Record/ })).not.toBeInTheDocument();

  // Start timer -> reveals Export button directly below Call 999
  fireEvent.click(screen.getByRole('button', { name: /Start Seizure Timer/ }));
  const exportBtn = screen.getByRole('button', { name: /Export Usage Record/ });
  expect(exportBtn).toBeInTheDocument();
  const call999 = screen.getByRole('link', { name: /CALL 999 AMBULANCE/ });
  expect(call999.compareDocumentPosition(exportBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(container.querySelector('.emergency-actions .emergency-btn-export')).toBe(exportBtn);

  // Advance timer, pause, resume, voice pause/play, record video, call 999, reset
  act(() => { vi.advanceTimersByTime(10000); });
  fireEvent.click(screen.getByRole('button', { name: /Pause Timer/ }));
  act(() => { vi.advanceTimersByTime(5000); });
  fireEvent.click(screen.getByRole('button', { name: /Resume Timer/ }));
  act(() => { vi.advanceTimersByTime(4000); });
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  fireEvent.click(screen.getByRole('button', { name: /Record Seizure Video/ }));
  fireEvent.click(call999);
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

  // Export button remains visible after Reset
  expect(screen.getByRole('button', { name: /Export Usage Record/ })).toBeInTheDocument();

  fireEvent.click(exportBtn);
  expect(exportSpy).toHaveBeenCalledTimes(1);
  const callArgs = exportSpy.mock.calls[0][0];
  expect(callArgs.locale).toBe('en');
  expect(callArgs.entries.map((entry) => entry.actionType)).toEqual([
    'timer_start',
    'timer_pause',
    'timer_resume',
    'voice_pause',
    'voice_play',
    'record_video',
    'call_999',
    'timer_reset',
  ]);
  // Timer reset captures pre-reset elapsed time (10s + 4s = 14s)
  expect(callArgs.entries[callArgs.entries.length - 1].elapsedSeconds).toBe(14);
});

test('leaving dialog shows 2 buttons when no actions exist and 3 export choices when actions exist', () => {
  const exportSpy = vi.spyOn(emergencyPdf, 'exportEmergencyLogPdf').mockReturnValue({
    filename: 'EFHK-emergency-log-20261202-180000.pdf',
    pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
  });
  const onCloseQuitDialog = vi.fn();
  const onConfirmQuit = vi.fn();

  const { rerender } = renderEmergency('en', {
    quitDialogOpen: true,
    onCloseQuitDialog,
    onConfirmQuit,
  });

  // No actions yet -> standard 2-button dialog
  const noActionDialog = screen.getByRole('dialog', { name: 'Quit Emergency Mode?' });
  expect(within(noActionDialog).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancel', 'Quit']);
  fireEvent.click(within(noActionDialog).getByRole('button', { name: 'Cancel' }));
  expect(onCloseQuitDialog).toHaveBeenCalledTimes(1);

  // Close dialog, take an action, then reopen leaving dialog
  rerender(
    <I18nProvider i18n={i18n}>
      <EmergencyPage
        language="en"
        quitDialogOpen={false}
        onCloseQuitDialog={onCloseQuitDialog}
        onConfirmQuit={onConfirmQuit}
      />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  rerender(
    <I18nProvider i18n={i18n}>
      <EmergencyPage
        language="en"
        quitDialogOpen
        onCloseQuitDialog={onCloseQuitDialog}
        onConfirmQuit={onConfirmQuit}
      />
    </I18nProvider>,
  );

  const exportDialog = screen.getByRole('dialog', { name: 'Quit Emergency Mode?' });
  expect(within(exportDialog).getByText(/doctor's reference/i)).toBeInTheDocument();
  expect(within(exportDialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
  expect(within(exportDialog).getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Export PDF & Quit',
    'Quit without Exporting',
    'Cancel',
  ]);

  // Export PDF & Quit triggers PDF export AND confirms quit
  fireEvent.click(within(exportDialog).getByRole('button', { name: 'Export PDF & Quit' }));
  expect(exportSpy).toHaveBeenCalledTimes(1);
  expect(onConfirmQuit).toHaveBeenCalledTimes(1);
});

test('logs a 5-minute warning milestone entry once when timer reaches 05:00 and again only after reset', () => {
  const exportSpy = vi.spyOn(emergencyPdf, 'exportEmergencyLogPdf').mockReturnValue({
    filename: 'EFHK-emergency-log-20261202-180500.pdf',
    pdfBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
  });

  renderEmergency('en');

  fireEvent.click(screen.getByRole('button', { name: /Start Seizure Timer/ }));
  vi.setSystemTime(new Date('2026-12-02T10:05:00Z'));
  act(() => { vi.advanceTimersByTime(500); });
  // Additional ticks above 5 minutes must not duplicate the alert entry.
  vi.setSystemTime(new Date('2026-12-02T10:05:15Z'));
  act(() => { vi.advanceTimersByTime(1000); });

  // System time is now 10:05:16Z (after 1000ms advance above); +5m => 10:10:16Z.
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  fireEvent.click(screen.getByRole('button', { name: /Start Seizure Timer/ }));
  vi.setSystemTime(new Date('2026-12-02T10:10:16Z'));
  act(() => { vi.advanceTimersByTime(500); });

  fireEvent.click(screen.getByRole('button', { name: /Export Usage Record/ }));
  expect(exportSpy).toHaveBeenCalledTimes(1);
  const { entries, labels } = exportSpy.mock.calls[0][0];
  expect(entries.map((entry) => entry.actionType)).toEqual([
    'timer_start',
    'timer_5min_alert',
    'timer_reset',
    'timer_start',
    'timer_5min_alert',
  ]);
  expect(entries[1].elapsedSeconds).toBe(300);
  expect(entries[4].elapsedSeconds).toBe(300);
  expect(labels.actionLabels.timer_5min_alert).toBe('5-Minute Seizure Warning Reached');
});
