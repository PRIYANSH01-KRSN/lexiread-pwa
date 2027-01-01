type AnalyticsEvent =
  | 'app_open'
  | 'book_open'
  | 'meaning_lookup'
  | 'pacer_start'
  | 'speed_calibrated'
  | 'note_saved'
  | 'theme_change'
  | 'comic_mode_toggle';

function getDeviceClass(): string {
  if (typeof window === 'undefined') return 'unknown';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

/**
 * Privacy-first anonymous telemetry:
 * Never sends book titles, words, notes, or user identifiers.
 * Silently no-ops offline or on local dev servers.
 */
export function trackEvent(
  event: AnalyticsEvent,
  meta?: Record<string, string | number | boolean>
): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (typeof window === 'undefined') return;
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return;
  }

  const payload = JSON.stringify({
    event,
    meta: {
      device: getDeviceClass(),
      ...meta,
    },
  });

  try {
    void fetch('/api/track', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore network errors
  }
}
