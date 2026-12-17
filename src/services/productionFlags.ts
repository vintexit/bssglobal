/**
 * Production vs demo mode — one gate for every demo-only affordance.
 *
 * Production default: demo features OFF. Enable explicitly with either
 *   · `VITE_DEMO_MODE=true` at build time, or
 *   · `?demo=true` in the URL (handy for previews and QA runs).
 *
 * Once `?demo=true` is seen, the flag sticks for the browser-tab session
 * (sessionStorage) so client-side routing that drops the query string
 * never mid-session flips a demo page back to the production gate.
 */

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const DEMO_SESSION_KEY = 'bssglobal.demo';

export function demoModeEnabled(): boolean {
  if (ENV.VITE_DEMO_MODE === 'true') return true;
  if (typeof window === 'undefined') return false;
  try {
    if (window.sessionStorage.getItem(DEMO_SESSION_KEY) === '1') return true;
    const enabled = new URLSearchParams(window.location.search).get('demo') === 'true';
    if (enabled) window.sessionStorage.setItem(DEMO_SESSION_KEY, '1');
    return enabled;
  } catch {
    return false;
  }
}
