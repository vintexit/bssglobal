/**
 * Visa policy — one source of truth for passport-specific visa reality.
 *
 * Visa categories and processing timelines depend on the traveller's
 * passport: South-Asian passport holders (BD/IN/PK/NP) apply for Schengen
 * and UK/US/CA/AU/NZ/JP/KR/CN destinations through embassy/VFS sticker
 * visas — never e-Visa/ETA — with realistic processing windows.
 */

import type { Country, VisaCategory, VisaRule } from '@/types/ecosystem';

const CITIZEN_KEY = 'bssglobal.citizenOf';

export const SOUTH_ASIAN_PASSPORTS: readonly string[] = ['BD', 'IN', 'PK', 'NP'];

/** Destinations where these passports always need an embassy/VFS sticker visa. */
const SCHENGEN: readonly string[] = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
  'IS', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK',
  'SI', 'ES', 'SE',
];

const STICKER_ONLY: Record<string, { hours: number; label: string }> = {};
for (const iso2 of SCHENGEN) {
  STICKER_ONLY[iso2] = { hours: 24 * 15, label: 'Schengen Sticker Visa (Embassy/VFS)' };
}
Object.assign(STICKER_ONLY, {
  GB: { hours: 24 * 15, label: 'UK Sticker Visa (Embassy/VFS)' },
  US: { hours: 24 * 20, label: 'US Visa (Embassy Interview)' },
  CA: { hours: 24 * 20, label: 'Canada Visa (Embassy/VFS)' },
  AU: { hours: 24 * 15, label: 'Australia Visa (Embassy/VFS)' },
  NZ: { hours: 24 * 15, label: 'New Zealand Visa (Embassy/VFS)' },
  JP: { hours: 24 * 10, label: 'Japan Visa (Embassy/VFS)' },
  KR: { hours: 24 * 10, label: 'Korea Visa (Embassy/VFS)' },
  CN: { hours: 24 * 10, label: 'China Visa (Embassy/VFS)' },
  IE: { hours: 24 * 15, label: 'Ireland Visa (Embassy/VFS)' },
});

/** Passport selector persistence — shared by the directory, country pages and wizard. */
export function getCitizenOf(): string {
  try {
    return window.localStorage.getItem(CITIZEN_KEY) ?? 'BD';
  } catch {
    return 'BD';
  }
}

export function saveCitizenOf(iso2: string): void {
  try {
    window.localStorage.setItem(CITIZEN_KEY, iso2);
  } catch {
    /* storage unavailable — in-memory default applies */
  }
}

function isStickerCase(countryIso2: string, citizenIso2: string): boolean {
  return SOUTH_ASIAN_PASSPORTS.includes(citizenIso2) && countryIso2 in STICKER_ONLY;
}

/** True when this passport must apply for this destination via embassy/VFS. */
export function isStickerVisa(countryIso2: string, citizenIso2: string): boolean {
  return isStickerCase(countryIso2, citizenIso2);
}

/**
 * Visa rules for this passport. Sticker-case destinations drop e-Visa/ETA
 * categories entirely and stretch processing to realistic embassy windows.
 */
export function rulesForPassport(country: Country, citizenIso2: string): VisaRule[] {
  const sticker = isStickerCase(country.iso2, citizenIso2);
  const minHours = sticker ? STICKER_ONLY[country.iso2]!.hours : 0;
  return country.visaRules
    .filter((rule) => !sticker || (rule.category !== 'e_visa' && rule.category !== 'eta'))
    .map((rule) => (sticker ? { ...rule, processingHours: Math.max(rule.processingHours, minHours) } : rule));
}

/** Human label for a visa rule on this passport (hero chips, tabs, cards). */
export function visaTypeLabel(rule: VisaRule, citizenIso2: string, countryIso2: string): string {
  if (isStickerCase(countryIso2, citizenIso2)) {
    if (rule.category === 'business') return `Business Visa — ${STICKER_ONLY[countryIso2]!.label}`;
    if (rule.category === 'work_employment') return `Work Visa — ${STICKER_ONLY[countryIso2]!.label}`;
    return STICKER_ONLY[countryIso2]!.label;
  }
  const labels: Record<VisaCategory, string> = {
    e_visa: 'e-Visa',
    eta: 'ETA',
    tourist: 'Tourist Visa',
    business: 'Business Visa',
    work_employment: 'Work & Employment Visa',
  };
  return labels[rule.category];
}

/** Region-appropriate travel medical insurance wording (Schengen needs €30k cover). */
const INSURANCE_BY_REGION: Record<string, string> = {
  AE: 'Travel medical insurance (UAE-approved policy)',
  SA: 'Travel medical insurance (Saudi-approved policy)',
  QA: 'Travel medical insurance (Qatar-approved policy)',
  OM: 'Travel medical insurance (Oman-approved policy)',
  BH: 'Travel medical insurance (Bahrain-approved policy)',
  KW: 'Travel medical insurance (Kuwait-approved policy)',
};

export function insuranceLabelFor(iso2: string): string {
  if (SCHENGEN.includes(iso2)) return 'Travel medical insurance (€30k cover)';
  if (iso2 === 'GB') return 'Travel medical insurance (UK-standard cover)';
  return INSURANCE_BY_REGION[iso2] ?? 'Travel medical insurance (destination-appropriate cover)';
}

/** Insurance highlight used in combo bundle copy (local-currency cover per region). */
const INSURANCE_CURRENCY: Record<string, string> = {
  AE: 'AED',
  SA: 'SAR',
  QA: 'QAR',
  OM: 'OMR',
  BH: 'BHD',
  KW: 'KWD',
  BD: 'BDT',
  IN: 'INR',
  PK: 'PKR',
  NP: 'NPR',
  LK: 'LKR',
};

export function insuranceShortLabelFor(iso2: string): string {
  if (SCHENGEN.includes(iso2)) return '€30k insurance';
  const currency = INSURANCE_CURRENCY[iso2];
  return currency ? `Travel insurance (${currency} cover)` : 'Travel insurance';
}
