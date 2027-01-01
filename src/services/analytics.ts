import { supabase } from './supabase';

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
 * Logs aggregate feature usage to both Netlify Edge Logs and Supabase analytics_events.
 * Never sends book titles, words, notes, or user identifiers.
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

  const device = getDeviceClass();
  const payload = JSON.stringify({
    event,
    meta: {
      device,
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

    void supabase
      .from('analytics_events')
      .insert({
        event,
        device,
        format: typeof meta?.format === 'string' ? meta.format : null,
        theme: typeof meta?.theme === 'string' ? meta.theme : null,
        cached: typeof meta?.cached === 'boolean' ? meta.cached : null,
      })
      .then(() => {}, () => {});
  } catch {
    // Ignore network errors
  }
}
