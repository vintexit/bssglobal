/**
 * Portal URL routing — each portal lives at its OWN address:
 *
 *   /        → Client  (bssglobal.vercel.app)
 *   /admin   → Admin
 *   /cockpit → Call-Center Cockpit
 *
 * Navigation is client-side (history.pushState) so the app never
 * reloads: the apiGateway singleton — the single central database
 * connection — survives every portal move and cross-portal live
 * sync keeps working. The URL is always shareable/bookmarkable.
 */

import type { PortalId } from '@/types/ecosystem';

export const PORTAL_PATHS: Record<PortalId, string> = {
  client: '/',
  admin: '/admin',
  cockpit: '/cockpit',
};

export function portalFromPath(pathname: string = window.location.pathname): PortalId {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === PORTAL_PATHS.admin) return 'admin';
  if (path === PORTAL_PATHS.cockpit) return 'cockpit';
  return 'client';
}

/**
 * Client-side portal navigation: updates the address bar, then lets the
 * caller switch state. No page reload → shared store stays mounted.
 */
export function pushPortalPath(portal: PortalId): void {
  const target = PORTAL_PATHS[portal];
  const current = window.location.pathname.replace(/\/+$/, '') || '/';
  if (current !== target) {
    window.history.pushState({ portal }, '', target);
  }
}

/** Subscribe to browser back/forward; returns the unsubscribe fn. */
export function onPortalPopState(handler: (portal: PortalId) => void): () => void {
  const listener = () => handler(portalFromPath());
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
}
