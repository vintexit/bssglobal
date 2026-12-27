/**
 * Which destinations the public site shows.
 *
 * The 13 configured countries (src/data/featuredCountries.ts) are live by
 * default. Anything else stays hidden until it is switched on — from the admin
 * portal today, from any surface later — because the storefront should not
 * advertise a destination the agency is not ready to process.
 *
 * Persisted in the browser so the admin toggle and the client site agree on
 * this device without a round trip; the same shape can move to a shared table
 * later without touching a single caller.
 */
import { FEATURED_COUNTRIES } from '@/data/featuredCountries';

const KEY = 'bss.activeDestinations.v1';
const EVENT = 'bss:destinations';

export function activeDestinations(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [...FEATURED_COUNTRIES];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...FEATURED_COUNTRIES];
    const clean = parsed.filter((iso): iso is string => typeof iso === 'string' && iso.length === 2);
    return clean.length > 0 ? clean.map((iso) => iso.toUpperCase()) : [...FEATURED_COUNTRIES];
  } catch {
    return [...FEATURED_COUNTRIES];
  }
}

export function isDestinationActive(iso2: string): boolean {
  return activeDestinations().includes(iso2.toUpperCase());
}

export function setActiveDestinations(list: readonly string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.map((iso) => iso.toUpperCase())));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* storage blocked — the site falls back to the configured list */
  }
}

export function toggleDestination(iso2: string): string[] {
  const iso = iso2.toUpperCase();
  const current = activeDestinations();
  const next = current.includes(iso) ? current.filter((c) => c !== iso) : [...current, iso];
  setActiveDestinations(next);
  return next;
}

export function resetDestinations(): string[] {
  setActiveDestinations(FEATURED_COUNTRIES);
  return [...FEATURED_COUNTRIES];
}

export function subscribeDestinations(handler: () => void): () => void {
  window.addEventListener(EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}
