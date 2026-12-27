/**
 * Portal + country-page URL routing — every view has its OWN address:
 *
 *   /                    → Client  (bssglobal.vercel.app)
 *   /admin               → Admin
 *   /cockpit             → Call-Center Cockpit
 *   /visa/:countrySlug   → dedicated full Country Visa Page (Client)
 *
 * Navigation is client-side (history.pushState) so the app never
 * reloads: the apiGateway singleton — the single central database
 * connection — survives every move and cross-portal live sync keeps
 * working. Every URL is shareable/bookmarkable and survives refresh.
 */

import type { PortalId } from '@/types/ecosystem';

export const PORTAL_PATHS: Record<PortalId, string> = {
  client: '/',
  admin: '/admin',
  cockpit: '/cockpit',
};

export interface AppLocation {
  portal: PortalId;
  /** Admin/cockpit sub-page, e.g. 'calls' for /admin/calls. */
  section: string | null;
  visaSlug: string | null;
  /** True when the address bar points at a path this app does not serve. */
  notFound: boolean;
}

export function visaPath(slug: string): string {
  return `/visa/${slug}`;
}

export function parseLocation(pathname: string = window.location.pathname): AppLocation {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === PORTAL_PATHS.admin) return { portal: 'admin', section: null, visaSlug: null, notFound: false };
  // The cockpit now lives inside the admin portal: old links keep working.
  if (path === PORTAL_PATHS.cockpit) return { portal: 'admin', section: null, visaSlug: null, notFound: false };
  if (path === PORTAL_PATHS.client) return { portal: 'client', section: null, visaSlug: null, notFound: false };
  const adminMatch = path.match(/^\/admin\/([a-z0-9-]+)$/);
  if (adminMatch) return { portal: 'admin', section: adminMatch[1]!, visaSlug: null, notFound: false };
  const cockpitMatch = path.match(/^\/cockpit\/([a-z0-9-]+)$/);
  if (cockpitMatch) return { portal: 'admin', section: cockpitMatch[1]!, visaSlug: null, notFound: false };
  const visaMatch = path.match(/^\/visa\/([a-z0-9-]+)$/);
  if (visaMatch) return { portal: 'client', section: null, visaSlug: visaMatch[1]!, notFound: false };
  // Anything else used to fall through to the home page with a wrong URL.
  return { portal: 'client', section: null, visaSlug: null, notFound: true };
}

function pushPath(target: string, state: unknown): void {
  const current = window.location.pathname.replace(/\/+$/, '') || '/';
  if (current !== target) window.history.pushState(state, '', target);
}

/** Client-side portal navigation: updates the address bar, no reload. */
export function pushPortalPath(portal: PortalId): void {
  pushPath(PORTAL_PATHS[portal], { portal });
}

/** Client-side navigation to one admin section page (/admin/<id>). */
export function pushAdminSection(section: string | null): void {
  pushPath(section ? `/admin/${section}` : '/admin', { portal: 'admin', section });
}

/** Client-side navigation to a dedicated country visa page. */
export function pushVisaPath(slug: string): void {
  pushPath(visaPath(slug), { portal: 'client', visaSlug: slug });
}

/** Subscribe to browser back/forward; returns the unsubscribe fn. */
export function onPortalPopState(handler: (loc: AppLocation) => void): () => void {
  const listener = () => handler(parseLocation());
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
}
