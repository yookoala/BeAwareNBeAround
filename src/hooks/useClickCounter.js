import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * @param {string} endpointUrl - Full URL to the PHP tracker script
 * @param {string} targetUrl - Canonical installation URL to track
 * @param {string} [installId] - Optional persistent identifier for the visitor
 * @param {string} [visitTarget] - Optional normalized entry subpath logged as action_target on mount visit
 */
export const useClickCounter = ({ endpointUrl, targetUrl, installId, visitTarget }) => {
  const [count, setCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  // Prevents duplicate tracking calls in React 18 Development StrictMode
  const hasTrackedRef = useRef(false);
  const errorRef = useRef(null);
  const activeControllerRef = useRef(null);
  const retryControllerRef = useRef(null);

  /**
   * Read the click count without logging a visit (GET)
   */
  const fetchClickCount = useCallback(
    async (controller) => {
      const { signal } = controller;
      activeControllerRef.current = controller;
      errorRef.current = null;
      setError(null);

      try {
        const query = new URLSearchParams({ url: targetUrl, action: 'click' });
        const response = await fetch(`${endpointUrl}?${query.toString()}`, {
          method: 'GET',
          credentials: 'include',
          signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP Error ${response.status}`);
        }

        const resData = await response.json();
        if (resData.status === 'success' && resData.metrics) {
          setCount(resData.metrics.total_views);
        } else {
          throw new Error(resData.message || 'Failed to fetch metrics');
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          errorRef.current = err.message;
          setError(err.message);
        }
      } finally {
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null;
        }
        if (!signal.aborted) {
          setLoaded(true);
        }
      }
    },
    [endpointUrl, targetUrl],
  );

  useEffect(() => {
    if (!endpointUrl || !targetUrl) {
      return undefined;
    }

    const controller = new AbortController();

    if (!hasTrackedRef.current) {
      hasTrackedRef.current = true;
      const visitBody = {
        url: targetUrl,
        log: true,
        install_id: installId,
        ...(visitTarget ? { action_target: visitTarget } : {}),
      };
      fetch(endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(visitBody),
      }).catch(() => {
        // Fire-and-forget analytics: visit failures never surface.
      });
    }

    (async () => {
      await fetchClickCount(controller);
    })();

    return () => {
      controller.abort();
      retryControllerRef.current?.abort();
      retryControllerRef.current = null;
    };
  }, [endpointUrl, targetUrl, installId, visitTarget, fetchClickCount]);

  const retryIfErrored = useCallback(() => {
    if (!endpointUrl || !targetUrl || !errorRef.current || activeControllerRef.current) {
      return;
    }
    const controller = new AbortController();
    retryControllerRef.current = controller;
    setLoaded(false);
    fetchClickCount(controller);
  }, [endpointUrl, targetUrl, fetchClickCount]);

  const trackClick = useCallback(
    async (buttonId) => {
      if (!endpointUrl || !targetUrl) {
        return;
      }
      try {
        const response = await fetch(endpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            url: targetUrl,
            log: true,
            install_id: installId,
            action: 'click',
            action_target: String(buttonId),
          }),
        });

        if (!response.ok) return;

        const resData = await response.json();
        if (resData.status === 'success' && resData.metrics) {
          setCount(resData.metrics.total_views);
        }
      } catch {
        // Fire-and-forget analytics: click failures never surface.
      }
    },
    [endpointUrl, targetUrl, installId],
  );

  const loading = endpointUrl && targetUrl ? !loaded : false;

  return { count, loading, error, trackClick, retryIfErrored };
};
