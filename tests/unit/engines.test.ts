import { describe, expect, it } from 'vitest';
import {
  analyzeRefusal,
  buildEmbassyPack,
  computeApprovalScore,
  maskPhone,
  screenDocument,
  simulatedExtractedName,
} from '@/services/engines';

describe('screenDocument — AI fraud & error screening', () => {
  const ctx = { applicantName: 'Nusrat Jahan', passportExpiry: '2031-06-01', dateOfBirth: '1992-04-14' };

  it('passes a clean passport scan', () => {
    const result = screenDocument('passport', { fileName: 'passport.pdf', fileSize: 420_000, fileType: 'application/pdf' }, ctx);
    expect(result.passed).toBe(true);
    expect(result.flags.filter((f) => f.severity === 'blocker')).toHaveLength(0);
  });

  it('blocks unsupported file types with Re-upload Required', () => {
    const result = screenDocument('photo', { fileName: 'photo.gif', fileSize: 300_000, fileType: 'image/gif' }, ctx);
    expect(result.passed).toBe(false);
    expect(result.flags[0]?.code).toBe('unsupported_type');
    expect(result.flags[0]?.message).toContain('Re-upload Required');
  });

  it('warns on blurred/undersized passport scans', () => {
    const result = screenDocument('passport', { fileName: 'p.jpg', fileSize: 12_000, fileType: 'image/jpeg' }, ctx);
    expect(result.passed).toBe(true); // quality warning, not a blocker
    expect(result.flags.some((f) => f.code === 'suspected_blur' && f.severity === 'warning')).toBe(true);
  });

  it('flags passports expiring within 6 months with the month count', () => {
    const soon = new Date(Date.now() + 4 * 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const result = screenDocument('passport', { fileName: 'passport.pdf', fileSize: 420_000, fileType: 'application/pdf' }, { ...ctx, passportExpiry: soon });
    expect(result.passed).toBe(false);
    const flag = result.flags.find((f) => f.code === 'passport_expiring');
    expect(flag?.message).toMatch(/Re-upload Required: Passport expires in \d+ months/);
  });

  it('raises Anomaly Alert on bank statement name mismatch', () => {
    const result = screenDocument('bank_statement', { fileName: 'name-john-doe.pdf', fileSize: 480_001, fileType: 'application/pdf' }, ctx);
    expect(result.extractedName).toBe('john doe');
    const flag = result.flags.find((f) => f.code === 'name_mismatch');
    expect(flag?.message).toBe('Anomaly Alert: Bank statement name mismatch (john doe).');
  });

  it('warns on oversized files and marks refusal letters informational', () => {
    const big = screenDocument('photo', { fileName: 'photo.png', fileSize: 13_000_000, fileType: 'image/png' }, ctx);
    expect(big.flags.some((f) => f.code === 'oversized' && f.severity === 'warning')).toBe(true);
    const refusal = screenDocument('refusal_letter', { fileName: 'refusal.pdf', fileSize: 90_000, fileType: 'application/pdf' }, ctx);
    expect(refusal.flags.some((f) => f.code === 'refusal_received' && f.severity === 'info')).toBe(true);
    expect(refusal.passed).toBe(true);
  });
});

describe('simulatedExtractedName', () => {
  it('derives a name from a name- token in the filename', () => {
    expect(simulatedExtractedName({ fileName: 'name-jane-doe.jpg', fileSize: 1, fileType: 'image/jpeg' }, 'Nusrat Jahan')).toBe('jane doe');
  });
  it('falls back to the applicant name', () => {
    expect(simulatedExtractedName({ fileName: 'passport.pdf', fileSize: 1, fileType: 'application/pdf' }, 'Nusrat Jahan')).toBe('Nusrat Jahan');
  });
});

describe('analyzeRefusal — statutory clause diagnosis', () => {
  it('diagnoses Schengen Art. 32(1)(a) for France/Germany', () => {
    expect(analyzeRefusal('FR', 'France', 'Kamal Hossain').clause).toContain('Art. 32(1)(a)');
    expect(analyzeRefusal('DE', 'Germany', 'Kamal Hossain').clause).toContain('Art. 32(1)(a)');
  });
  it('diagnoses INA 214(b) for the US and Appendix V for the UK', () => {
    expect(analyzeRefusal('US', 'United States', 'Kamal Hossain').clause).toContain('214(b)');
    expect(analyzeRefusal('GB', 'United Kingdom', 'Kamal Hossain').clause).toContain('Appendix V');
  });
  it('generates a rebuttal letter naming the applicant + evidence checklist', () => {
    const analysis = analyzeRefusal('AE', 'United Arab Emirates', 'Tariqul Islam');
    expect(analysis.rebuttalLetter).toContain('Tariqul Islam');
    expect(analysis.evidenceChecklist.length).toBeGreaterThanOrEqual(4);
  });
});

describe('computeApprovalScore — 0–99% probability', () => {
  it('reaches High Approval Chance for strong applicants', () => {
    const score = computeApprovalScore({ passportValidityMonths: 48, travelHistoryCount: 6, bankBalanceUsd: 12_000, employmentYears: 5, priorRefusals: 0, openFlags: 0 });
    expect(score.score).toBeGreaterThanOrEqual(90);
    expect(score.score).toBeLessThanOrEqual(99);
    expect(score.band).toBe('High Approval Chance');
  });
  it('flags Risk + recommendations for weak files', () => {
    const score = computeApprovalScore({ passportValidityMonths: 4, travelHistoryCount: 0, bankBalanceUsd: 800, employmentYears: 0, priorRefusals: 2, openFlags: 3 });
    expect(score.band).toBe('Risk');
    expect(score.score).toBeLessThan(75);
    expect(score.recommendations.length).toBeGreaterThanOrEqual(2);
  });
  it('stays within 5–99 bounds and names its factors', () => {
    const score = computeApprovalScore({ passportValidityMonths: 0, travelHistoryCount: 0, bankBalanceUsd: 0, employmentYears: 0, priorRefusals: 9, openFlags: 9 });
    expect(score.score).toBeGreaterThanOrEqual(5);
    expect(score.factors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('maskPhone — staff anti-fraud privacy', () => {
  it('masks the middle of the number for non-super-admins', () => {
    expect(maskPhone('+8801712345678', false)).toBe('+88017****78');
  });
  it('shows the full number to super admins and short inputs', () => {
    expect(maskPhone('+8801712345678', true)).toBe('+8801712345678');
    expect(maskPhone('12345', false)).toBe('*****');
  });
});

describe('buildEmbassyPack — auto-generated embassy documents', () => {
  const pack = buildEmbassyPack({
    applicantName: 'Kamal Hossain',
    passportNumber: 'BD1234567',
    nationalityIso2: 'BD',
    dateOfBirth: '1990-01-01',
    passportExpiry: '2030-01-01',
    countryName: 'France',
    iso2: 'FR',
    categoryLabel: 'Tourist / Short Stay',
    processingHours: 120,
    maxStayDays: 5,
  });
  it('produces a form sheet with applicant fields', () => {
    expect(pack.formPreview.length).toBeGreaterThanOrEqual(8);
    expect(pack.formPreview.some((row) => row.label === 'Full name (as in passport)' && row.value === 'Kamal Hossain')).toBe(true);
  });
  it('produces a 5-day itinerary and personalized cover letter', () => {
    expect(pack.itinerary.length).toBe(5);
    expect(pack.coverLetter).toContain('Kamal Hossain');
    expect(pack.coverLetter).toContain('France');
  });
});
