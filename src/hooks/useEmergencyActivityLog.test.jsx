import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { EMERGENCY_ACTIONS, useEmergencyActivityLog } from './useEmergencyActivityLog';

function ActivityLogProbe() {
  const { entries, hasActions, recordAction, clear } = useEmergencyActivityLog();
  return (
    <div>
      <div data-testid="has-actions">{String(hasActions)}</div>
      <div data-testid="count">{entries.length}</div>
      <pre data-testid="entries">{JSON.stringify(entries)}</pre>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.TIMER_START, 0)}>start</button>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.TIMER_PAUSE, 12)}>pause</button>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.TIMER_RESUME, 12)}>resume</button>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.TIMER_RESET, 45)}>reset</button>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.VOICE_PLAY, 15)}>voice-play</button>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.VOICE_PAUSE, 20)}>voice-pause</button>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.RECORD_VIDEO, 25)}>record</button>
      <button type="button" onClick={() => recordAction(EMERGENCY_ACTIONS.CALL_999, 305)}>call999</button>
      <button type="button" onClick={clear}>clear</button>
    </div>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-04T06:30:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

test('starts empty with hasActions false and appends ordered entries with timestamps and elapsed seconds', () => {
  render(<ActivityLogProbe />);

  expect(screen.getByTestId('has-actions')).toHaveTextContent('false');
  expect(screen.getByTestId('count')).toHaveTextContent('0');

  fireEvent.click(screen.getByText('start'));
  vi.setSystemTime(new Date('2026-12-04T06:30:12.000Z'));
  fireEvent.click(screen.getByText('pause'));
  vi.setSystemTime(new Date('2026-12-04T06:30:45.000Z'));
  fireEvent.click(screen.getByText('reset'));

  expect(screen.getByTestId('has-actions')).toHaveTextContent('true');
  expect(screen.getByTestId('count')).toHaveTextContent('3');

  const entries = JSON.parse(screen.getByTestId('entries').textContent);
  expect(entries).toEqual([
    {
      id: 1,
      actionType: EMERGENCY_ACTIONS.TIMER_START,
      timestampMs: Date.parse('2026-12-04T06:30:00.000Z'),
      elapsedSeconds: 0,
    },
    {
      id: 2,
      actionType: EMERGENCY_ACTIONS.TIMER_PAUSE,
      timestampMs: Date.parse('2026-12-04T06:30:12.000Z'),
      elapsedSeconds: 12,
    },
    {
      id: 3,
      actionType: EMERGENCY_ACTIONS.TIMER_RESET,
      timestampMs: Date.parse('2026-12-04T06:30:45.000Z'),
      elapsedSeconds: 45,
    },
  ]);
});

test('records all emergency action types without clearing on timer_reset, and supports explicit clear()', () => {
  render(<ActivityLogProbe />);

  fireEvent.click(screen.getByText('voice-play'));
  fireEvent.click(screen.getByText('voice-pause'));
  fireEvent.click(screen.getByText('record'));
  fireEvent.click(screen.getByText('call999'));
  fireEvent.click(screen.getByText('resume'));
  fireEvent.click(screen.getByText('reset'));

  const entries = JSON.parse(screen.getByTestId('entries').textContent);
  expect(entries.map((entry) => entry.actionType)).toEqual([
    EMERGENCY_ACTIONS.VOICE_PLAY,
    EMERGENCY_ACTIONS.VOICE_PAUSE,
    EMERGENCY_ACTIONS.RECORD_VIDEO,
    EMERGENCY_ACTIONS.CALL_999,
    EMERGENCY_ACTIONS.TIMER_RESUME,
    EMERGENCY_ACTIONS.TIMER_RESET,
  ]);
  expect(entries.map((entry) => entry.id)).toEqual([1, 2, 3, 4, 5, 6]);

  fireEvent.click(screen.getByText('clear'));
  expect(screen.getByTestId('has-actions')).toHaveTextContent('false');
  expect(screen.getByTestId('count')).toHaveTextContent('0');
});
