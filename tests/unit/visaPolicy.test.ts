import { describe, expect, it } from 'vitest';
import {
  BANK_STATEMENT_MONTHS,
  bankStatementDocLabel,
} from '@/data/fixtures';
import { computeVisaQuote } from '@/services/feeMath';
import {
  insuranceLabelFor,
  insuranceShortLabelFor,
  rulesForPassport,
  visaTypeLabel,
} from '@/services/visaPolicy';
import type { Country, VisaRule } from '@/types/ecosystem';

const rule = (over: Partial<VisaRule>): VisaRule => ({
  category: 'tourist',
  processingHours: 72,
  validityDays: 180,
  maxStayDays: 90,
  feeUsd: 130,
  approvalRate: 0.92,
  badges: ['Popular'],
  requiredDocs: ['Passport', 'Photo'],
  ...over,
});

const france = (visaRules: VisaRule[]): Country => ({
  id: 'cty-fr',
  iso2: 'FR',
  name: 'France',
  flagEmoji: '🇫🇷',
  region: 'Europe',
  visaRules,
});

describe('passport-specific visa policy rules', () => {
  it('drops e_visa/eta categories for South Asian passports', () => {
    const country = france([
      rule({ category: 'tourist' }),
      rule({ category: 'e_visa', processingHours: 48 }),
    ]);
    const bd = rulesForPassport(country, 'BD');
    expect(bd.map((r) => r.category)).toEqual(['tourist']);
    expect(bd[0].processingHours).toBe(360); // ≥ 15 days floor for Schengen/UK
  });

  it('keeps the rules unchanged for non-South-Asian passports', () => {
    const country = france([rule({ category: 'tourist' }), rule({ category: 'e_visa' })]);
    const fr = rulesForPassport(country, 'FR');
    expect(fr.map((r) => r.category)).toEqual(['tourist', 'e_visa']);
    expect(fr[0].processingHours).toBe(72);
  });

  it('labels sticker visas embassy-style and computes insurance labels', () => {
    expect(visaTypeLabel(rule({}), 'BD', 'FR')).toBe('Schengen Sticker Visa (Embassy/VFS)');
    expect(visaTypeLabel(rule({ category: 'business' }), 'BD', 'FR')).toBe('Business Visa — Schengen Sticker Visa (Embassy/VFS)');
    expect(visaTypeLabel(rule({ category: 'work_employment' }), 'US', 'AE')).toBe('Work & Employment Visa');
    expect(insuranceLabelFor('FR')).toBe('Travel medical insurance (€30k cover)');
    expect(insuranceLabelFor('AE')).toContain('UAE');
    expect(insuranceShortLabelFor('BD')).toContain('BDT');
    expect(insuranceShortLabelFor('AE')).toContain('AED');
    expect(insuranceShortLabelFor('FR')).toContain('€30k');
  });

  it('bank statement duration has a single source of truth', () => {
    expect(BANK_STATEMENT_MONTHS).toBe(3);
    expect(bankStatementDocLabel()).toBe('Bank Statement (last 3 months)');
  });

  it('fee math carries region-appropriate insurance labels', () => {
    const base = { visaFeeUsd: 99, zeroHassle: true, itineraryDays: 7 };
    const fr = computeVisaQuote({ ...base, insuranceLabel: insuranceLabelFor('FR') });
    expect(fr.lines.some((l) => l.label.includes('€30k'))).toBe(true);
    const ae = computeVisaQuote({ ...base, insuranceLabel: insuranceLabelFor('AE') });
    expect(ae.lines.some((l) => l.label.includes('UAE'))).toBe(true);
    // default label preserved for existing feeMath behavior
    expect(computeVisaQuote(base).lines.some((l) => l.label.includes('€30k'))).toBe(true);
  });
});
