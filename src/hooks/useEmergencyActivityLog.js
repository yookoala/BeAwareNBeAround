import { useCallback, useRef, useState } from 'react';

export const EMERGENCY_ACTIONS = Object.freeze({
  TIMER_START: 'timer_start',
  TIMER_RESUME: 'timer_resume',
  TIMER_PAUSE: 'timer_pause',
  TIMER_RESET: 'timer_reset',
  VOICE_PLAY: 'voice_play',
  VOICE_PAUSE: 'voice_pause',
  RECORD_VIDEO: 'record_video',
  CALL_999: 'call_999',
  TIMER_5MIN_ALERT: 'timer_5min_alert',
});

export function useEmergencyActivityLog() {
  const [entries, setEntries] = useState([]);
  const nextIdRef = useRef(1);

  const recordAction = useCallback((actionType, elapsedSeconds = 0, timestampMs = Date.now()) => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    const safeElapsed = Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0
      ? Math.floor(elapsedSeconds)
      : 0;
    const entry = {
      id,
      actionType,
      timestampMs,
      elapsedSeconds: safeElapsed,
    };
    setEntries((prev) => [...prev, entry]);
    return entry;
  }, []);

  const clear = useCallback(() => {
    nextIdRef.current = 1;
    setEntries([]);
  }, []);

  return {
    entries,
    hasActions: entries.length > 0,
    recordAction,
    clear,
  };
}
