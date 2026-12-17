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

/**
 * Canonical production hostnames. On these, `?demo=true` is IGNORED: the
 * internal portals must always sit behind the staff auth gate. Preview
 * deployments (*.vercel.app previews), localhost and QA hosts keep the
 * URL toggle so the demo experience stays testable.
 */
const PRODUCTION_HOSTS = new Set(['bssglobal.vercel.app', 'www.bssglobal.vercel.app']);

function urlDemoAllowed(): boolean {
  if (typeof window === 'undefined') return false;
  return !PRODUCTION_HOSTS.has(window.location.hostname);
}

export function demoModeEnabled(): boolean {
  if (ENV.VITE_DEMO_MODE === 'true') return true;
  if (typeof window === 'undefined') return false;
  if (!urlDemoAllowed()) {
    // Never let a stale demo flag survive on a production host.
    try {
      window.sessionStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      /* storage unavailable */
    }
    return false;
  }
  try {
    if (window.sessionStorage.getItem(DEMO_SESSION_KEY) === '1') return true;
    const enabled = new URLSearchParams(window.location.search).get('demo') === 'true';
    if (enabled) window.sessionStorage.setItem(DEMO_SESSION_KEY, '1');
    return enabled;
  } catch {
    return false;
  }
}
