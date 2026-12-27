/**
 * Featured destinations — the country list the storefront shows by default.
 *
 * One place to edit. Add an ISO-2 code here and the destination appears on the
 * home grid in this order, with no other change anywhere in the app. Every
 * country in destinationArt stays searchable and every visa can still be
 * checked, so the featured list only decides what is promoted, never what is
 * possible.
 */
export const FEATURED_COUNTRIES: readonly string[] = [
  'SG', // Singapore
  'AU', // Australia
  'RS', // Serbia
  'FJ', // Fiji
  'MY', // Malaysia
  'SA', // Saudi Arabia
  'AE', // United Arab Emirates
  'PT', // Portugal
  'GE', // Georgia
  'CN', // China
  'HK', // Hong Kong
  'TH', // Thailand
  'JP', // Japan
];

export function isFeatured(iso2: string): boolean {
  return FEATURED_COUNTRIES.includes(iso2.toUpperCase());
}

export function featuredRank(iso2: string): number {
  const i = FEATURED_COUNTRIES.indexOf(iso2.toUpperCase());
  return i === -1 ? Number.MAX_SAFE_INTEGER : i;
}
