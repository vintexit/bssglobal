/**
 * Destination card / country-page artwork helpers, shared by the
 * Visas directory grid and the dedicated /visa/:slug country pages.
 *
 * europe.jpg (the Paris scene) is reserved for France ONLY — every other
 * European card draws from the other European scenes so no two leading
 * destinations recycle the same photo.
 */

export const REGION_IMAGES: Record<string, string> = {
  // British Isles
  GB: 'destinations/uk.jpg',
  IE: 'destinations/uk.jpg',
  // France — the only holder of the Paris scene
  FR: 'destinations/europe.jpg',
  // Central Europe — Bavarian/alpine scene
  DE: 'destinations/germany.jpg',
  CH: 'destinations/germany.jpg',
  AT: 'destinations/germany.jpg',
  PL: 'destinations/germany.jpg',
  CZ: 'destinations/germany.jpg',
  SK: 'destinations/germany.jpg',
  BE: 'destinations/germany.jpg',
  LU: 'destinations/germany.jpg',
  HU: 'destinations/germany.jpg',
  // Mediterranean — Roman/coastal scene
  IT: 'destinations/italy.jpg',
  GR: 'destinations/italy.jpg',
  MT: 'destinations/italy.jpg',
  CY: 'destinations/italy.jpg',
  HR: 'destinations/italy.jpg',
  SI: 'destinations/italy.jpg',
  // Iberian — Barcelona scene (Spain only)
  ES: 'destinations/spain.jpg',
  PT: 'destinations/portugal.jpg',
  // Balkan peninsula — Adriatic/old-town sub-region scenes
  RS: 'destinations/montenegro.jpg',
  BA: 'destinations/montenegro.jpg',
  MK: 'destinations/montenegro.jpg',
  BG: 'destinations/montenegro.jpg',
  ME: 'destinations/montenegro.jpg',
  AL: 'destinations/albania.jpg',
  // Carpathian/Eastern Europe
  RO: 'destinations/germany.jpg',
  MD: 'destinations/germany.jpg',
  // Northern Europe — canal scene
  NL: 'destinations/netherlands.jpg',
  SE: 'destinations/netherlands.jpg',
  NO: 'destinations/netherlands.jpg',
  DK: 'destinations/netherlands.jpg',
  FI: 'destinations/netherlands.jpg',
  IS: 'destinations/netherlands.jpg',
  EE: 'destinations/netherlands.jpg',
  LV: 'destinations/netherlands.jpg',
  LT: 'destinations/netherlands.jpg',
  UA: 'destinations/netherlands.jpg',
  // Middle East / Caucasus
  TR: 'destinations/middle-east.jpg',
  GE: 'destinations/middle-east.jpg',
  AM: 'destinations/middle-east.jpg',
  AZ: 'destinations/middle-east.jpg',
  AE: 'destinations/middle-east.jpg',
  SA: 'destinations/middle-east.jpg',
  QA: 'destinations/middle-east.jpg',
  KW: 'destinations/middle-east.jpg',
  BH: 'destinations/middle-east.jpg',
  OM: 'destinations/middle-east.jpg',
  JO: 'destinations/middle-east.jpg',
  LB: 'destinations/middle-east.jpg',
  EG: 'destinations/middle-east.jpg',
  // South Asia
  BD: 'destinations/south-asia.jpg',
  IN: 'destinations/south-asia.jpg',
  PK: 'destinations/south-asia.jpg',
  LK: 'destinations/south-asia.jpg',
  NP: 'destinations/south-asia.jpg',
  // Southeast Asia
  MY: 'destinations/southeast-asia.jpg',
  TH: 'destinations/southeast-asia.jpg',
  SG: 'destinations/southeast-asia.jpg',
  ID: 'destinations/southeast-asia.jpg',
  VN: 'destinations/southeast-asia.jpg',
  PH: 'destinations/southeast-asia.jpg',
  KH: 'destinations/southeast-asia.jpg',
  // East Asia
  JP: 'destinations/east-asia.jpg',
  KR: 'destinations/east-asia.jpg',
  CN: 'destinations/east-asia.jpg',
  HK: 'destinations/east-asia.jpg',
  TW: 'destinations/east-asia.jpg',
  // Americas
  US: 'destinations/americas.jpg',
  CA: 'destinations/americas.jpg',
  MX: 'destinations/americas.jpg',
  BR: 'destinations/americas.jpg',
  AR: 'destinations/americas.jpg',
  CL: 'destinations/americas.jpg',
  CO: 'destinations/americas.jpg',
  PE: 'destinations/americas.jpg',
  // Africa
  ZA: 'destinations/africa.jpg',
  KE: 'destinations/africa.jpg',
  MA: 'destinations/africa.jpg',
  NG: 'destinations/africa.jpg',
  // Oceania
  AU: 'destinations/oceania.jpg',
  NZ: 'destinations/oceania.jpg',
};

export const FALLBACK_IMAGES = [
  'destinations/germany.jpg',
  'destinations/italy.jpg',
  'destinations/spain.jpg',
  'destinations/netherlands.jpg',
];

export function destinationImage(iso2: string): string {
  const rel =
    REGION_IMAGES[iso2] ??
    FALLBACK_IMAGES[(iso2.charCodeAt(0) + iso2.charCodeAt(1)) % FALLBACK_IMAGES.length];
  // Absolute path — relative would resolve to /visa/destinations/… on
  // country pages and fall into the SPA rewrite (broken image).
  return rel.startsWith('/') ? rel : `/${rel}`;
}

/** Deterministic per-country tint so the grid never looks copy-pasted. */
export function countryTint(iso2: string): string {
  const hue = (iso2.charCodeAt(0) * 7 + iso2.charCodeAt(1) * 13) % 360;
  return `linear-gradient(180deg, hsla(${hue}, 75%, 52%, 0.42) 0%, hsla(${hue}, 68%, 32%, 0.18) 38%, rgba(5, 10, 22, 0.18) 62%, rgba(5, 10, 22, 0.82) 100%)`;
}

/** Deterministic crop shift — the same source photo reads differently per country. */
export function countryCrop(iso2: string): string {
  const positions = ['center 22%', 'center 50%', 'center 78%', 'left 40%', 'right 40%'];
  return positions[(iso2.charCodeAt(0) + iso2.charCodeAt(1)) % positions.length];
}

/** URL slug for a country page: "United Arab Emirates" → "united-arab-emirates". */
export function countrySlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function validityLabel(days: number): string {
  if (days >= 365) {
    const years = Math.round(days / 365);
    return `${years} YEAR${years === 1 ? '' : 'S'}`;
  }
  return `${days} DAYS`;
}

export function visaByDate(hours: number): string {
  const when = new Date(Date.now() + hours * 3600 * 1000);
  return when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function approvalLabel(rate: number): string {
  return `${Math.round(rate * 100)}% approval`;
}
