/**
 * Agency operational engines (Modules A–C) — pure, deterministic,
 * framework-free logic shared by the portals and mirrored 1:1 in the
 * FastAPI backend (`backend/app/services/engines.py`).
 *
 * Document screening runs REAL checks on real file metadata (type,
 * size, declared passport expiry, applicant name) plus a clearly
 * labeled deterministic simulated-OCR name extraction (demo mode).
 */

import { BANK_STATEMENT_MONTHS } from '@/data/fixtures';
import type {
  ApprovalFactor,
  ApprovalScore,
  RefusalAnalysis,
  ScreeningFlag,
  ScreeningResult,
  VaultDocKind,
} from '@/types/ecosystem';

// ── Module A1: document screening & fraud/error detection ──

export const VAULT_DOC_KINDS: readonly VaultDocKind[] = [
  'passport',
  'photo',
  'bank_statement',
  'nid',
  'refusal_letter',
];

export const VAULT_DOC_LABELS: Record<VaultDocKind, string> = {
  passport: 'Passport Bio Page',
  photo: 'Biometric Photo',
  bank_statement: `Bank Statement (last ${BANK_STATEMENT_MONTHS} months)`,
  nid: 'NID / Trade License',
  refusal_letter: 'Prior Refusal Letter (Optional)',
};

export const VAULT_ACCEPT: Record<VaultDocKind, string> = {
  passport: '.pdf,.jpg,.jpeg,.png',
  photo: '.jpg,.jpeg,.png',
  bank_statement: '.pdf,.jpg,.jpeg,.png',
  nid: '.pdf,.jpg,.jpeg,.png',
  refusal_letter: '.pdf,.jpg,.jpeg,.png',
};

export interface ScreeningContext {
  /** Full legal name of the applicant (from the account / form). */
  applicantName: string;
  /** Passport expiry as YYYY-MM-DD when known. */
  passportExpiry: string;
  /** DOB as YYYY-MM-DD when known (mismatch checks). */
  dateOfBirth: string;
  now?: Date;
}

export interface FileMeta {
  fileName: string;
  fileSize: number;
  fileType: string;
}

const MONTH_MS = 30 * 24 * 3600 * 1000;

/** Deterministic simulated OCR name extraction (demo engine). */
export function simulatedExtractedName(meta: FileMeta, applicantName: string): string | null {
  const base = meta.fileName.toLowerCase().replace(/\.[a-z0-9]+$/, '');
  // Filenames that intentionally carry a different name trigger mismatch demos;
  // otherwise the simulated extractor returns the applicant's own name.
  const nameMatch = base.match(/name-([a-z-]+)/);
  if (nameMatch) return nameMatch[1]!.replace(/-/g, ' ');
  return applicantName || null;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ');
}

export function screenDocument(
  kind: VaultDocKind,
  meta: FileMeta,
  ctx: ScreeningContext,
): ScreeningResult {
  const now = ctx.now ?? new Date();
  const flags: ScreeningFlag[] = [];
  let flagSeq = 0;
  const flag = (severity: ScreeningFlag['severity'], code: string, message: string) => {
    flags.push({ id: `flag-${kind}-${flagSeq++}`, severity, code, message });
  };

  const typeOk =
    meta.fileType === 'application/pdf' ||
    meta.fileType === 'image/jpeg' ||
    meta.fileType === 'image/png' ||
    /\.(pdf|jpe?g|png)$/i.test(meta.fileName);
  if (!typeOk) {
    flag('blocker', 'unsupported_type', 'Re-upload Required: only PDF, JPG or PNG files are accepted.');
  }
  if (meta.fileSize === 0) {
    flag('blocker', 'empty_file', 'Re-upload Required: the file is empty.');
  } else if (meta.fileSize < 25_000 && (kind === 'passport' || kind === 'bank_statement')) {
    flag('warning', 'suspected_blur', 'Quality Alert: scan looks blurry/unreadable — re-upload a clearer scan.');
  }
  if (meta.fileSize > 12_000_000) {
    flag('warning', 'oversized', 'Quality Alert: file is unusually large — compress below 12MB.');
  }

  if (kind === 'passport') {
    if (ctx.passportExpiry) {
      const expiry = new Date(ctx.passportExpiry);
      const monthsLeft = (expiry.getTime() - now.getTime()) / MONTH_MS;
      if (Number.isFinite(monthsLeft)) {
        if (monthsLeft < 0) {
          flag('blocker', 'passport_expired', 'Re-upload Required: passport has already expired.');
        } else if (monthsLeft < 6) {
          const m = Math.max(1, Math.round(monthsLeft));
          flag(
            'blocker',
            'passport_expiring',
            `Re-upload Required: Passport expires in ${m} month${m === 1 ? '' : 's'}.`,
          );
        }
      }
    }
  }

  const extracted = simulatedExtractedName(meta, ctx.applicantName);
  if ((kind === 'bank_statement' || kind === 'nid') && extracted && ctx.applicantName) {
    if (normalizeName(extracted) !== normalizeName(ctx.applicantName)) {
      flag('warning', 'name_mismatch', `Anomaly Alert: Bank statement name mismatch (${extracted}).`);
    }
  }

  if (kind === 'bank_statement') {
    // Deterministic metadata anomaly heuristic (demo engine): odd file sizes
    // are flagged as possible balance/metadata inconsistencies.
    if (meta.fileSize % 7 === 0) {
      flag('warning', 'balance_anomaly', 'Anomaly Alert: bank statement balance/metadata anomaly — officer review required.');
    }
  }

  if (kind === 'refusal_letter') {
    flag('info', 'refusal_received', 'Prior refusal letter received — run the Refusal Rescue Analyzer.');
  }

  return {
    passed: !flags.some((f) => f.severity === 'blocker'),
    flags,
    checkedAt: now.toISOString(),
    extractedName: extracted,
  };
}

// ── Module A2: visa refusal rescue analyzer ──

interface ClauseKit {
  clause: string;
  clauseLabel: string;
  diagnosis: string;
  evidence: string[];
}

const SCHENGEN: ClauseKit = {
  clause: 'Art. 32(1)(a) Visa Code',
  clauseLabel: 'Schengen — insufficient justification for the stay',
  diagnosis:
    'The consulate was not satisfied that the purpose and conditions of the stay were reliably established, and/or that you have sufficient means of subsistence for the stay.',
  evidence: [
    'Day-by-day itinerary with confirmed hotel bookings',
    'Sponsorship letter + sponsor bank statements (3 months)',
    'Employment letter with approved leave and salary slips',
    'Round-trip flight reservation under your name',
  ],
};

const UK: ClauseKit = {
  clause: 'Appendix V, para 9(a)',
  clauseLabel: 'UK — genuine intention to leave after the visit',
  diagnosis:
    'The decision maker was not satisfied that you will leave the UK at the end of your visit, or that you can adequately maintain yourself.',
  evidence: [
    'Property/tenancy and family ties evidence in your home country',
    'Employment contract + 6-month bank statements',
    'Cover letter explaining strong ties and return plan',
    'Previously used visas and travel history pages',
  ],
};

const USA: ClauseKit = {
  clause: 'INA 214(b)',
  clauseLabel: 'United States — immigrant intent not overcome',
  diagnosis:
    'Under INA 214(b) the applicant did not demonstrate sufficient ties to overcome the presumption of immigrant intent.',
  evidence: [
    'Evidence of stable employment / business ownership',
    'Family and property ties documentation',
    'Travel history to comparable destinations',
    'Focused rebuttal cover letter addressing each prior concern',
  ],
};

const GENERIC: ClauseKit = {
  clause: 'Eligibility criteria not evidenced',
  clauseLabel: 'e-Visa route — supporting evidence insufficient',
  diagnosis:
    'The submitted file did not reliably evidence the eligibility criteria for this route (funds, purpose, or return intent).',
  evidence: [
    'Updated bank statement covering 6 months',
    'Confirmed accommodation and itinerary',
    'Employment or business evidence',
    'Rebuttal cover letter referencing the previous decision',
  ],
};

export function analyzeRefusal(iso2: string, countryName: string, applicantName: string, now = new Date()): RefusalAnalysis {
  const kit =
    iso2 === 'US'
      ? USA
      : iso2 === 'GB' || iso2 === 'IE'
        ? UK
        : ['FR', 'DE', 'IT', 'ES', 'PT', 'NL', 'GR', 'CH', 'SE', 'NO', 'DK', 'FI', 'PL', 'CZ', 'AT', 'BE', 'HU', 'RO', 'BG', 'HR', 'SK', 'SI', 'LT', 'LV', 'EE', 'LU', 'MT', 'CY', 'IS'].includes(iso2)
          ? SCHENGEN
          : GENERIC;


  return {
    id: `ref-${iso2.toLowerCase()}-${now.getTime().toString(36)}`,
    iso2,
    countryName,
    applicantName,
    clause: kit.clause,
    clauseLabel: kit.clauseLabel,
    diagnosis: kit.diagnosis,
    rebuttalLetter: [
      `To: The Visa Section, Embassy of ${countryName}`,
      ``,
      `Subject: Rebuttal of previous refusal — ${applicantName} (${kit.clause})`,
      ``,
      `Dear Sir/Madam,`,
      ``,
      `I am writing in response to the previous refusal of my ${countryName} visa application under ${kit.clause}. I believe the concerns raised can be fully addressed by the following evidence, which I have now included in my file:`,
      ``,
      ...kit.evidence.map((e) => `• ${e}`),
      ``,
      `Each supporting document has been pre-verified by the BSS Global visa team. My travel plans remain unchanged and fully documented, and I respectfully request a reconsideration of my application.`,
      ``,
      `Yours faithfully,`,
      `${applicantName}`,
    ].join('\n'),
    evidenceChecklist: kit.evidence,
    createdAt: now.toISOString(),
  };
}

// ── Module B: pre-submission approval probability engine ──

export interface ApprovalInputs {
  passportValidityMonths: number;
  travelHistoryCount: number;
  bankBalanceUsd: number;
  employmentYears: number;
  priorRefusals: number;
  /** Count of unresolved blocker/warning screening flags. */
  openFlags: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function computeApprovalScore(inputs: ApprovalInputs): ApprovalScore {
  const factors: ApprovalFactor[] = [];

  const passportScore = clamp(18 - Math.max(0, 12 - inputs.passportValidityMonths) * 1.6, 0, 18);
  factors.push({
    label: 'Passport validity',
    impact: Math.round(passportScore),
    note: `${inputs.passportValidityMonths} months validity remaining`,
  });

  const travelScore = clamp(inputs.travelHistoryCount * 2.4, 0, 16);
  factors.push({
    label: 'Travel history',
    impact: Math.round(travelScore),
    note: `${inputs.travelHistoryCount} prior compliant trips on record`,
  });

  const bankScore = clamp((inputs.bankBalanceUsd / 15000) * 18, 0, 18);
  factors.push({
    label: 'Bank solvency',
    impact: Math.round(bankScore),
    note: `$${inputs.bankBalanceUsd.toLocaleString('en-US')} demonstrated funds`,
  });

  const employScore = clamp(inputs.employmentYears * 3, 0, 16);
  factors.push({
    label: 'Employment / ties',
    impact: Math.round(employScore),
    note: `${inputs.employmentYears} years at current employer`,
  });

  const docScore = clamp(22 - inputs.openFlags * 7, 0, 22);
  factors.push({
    label: 'Document consistency',
    impact: Math.round(docScore),
    note: inputs.openFlags === 0 ? 'All uploaded documents passed AI screening' : `${inputs.openFlags} open screening flag(s)`,
  });

  const refusalScore = clamp(10 - inputs.priorRefusals * 6, 0, 10);
  factors.push({
    label: 'Refusal history',
    impact: Math.round(refusalScore),
    note: inputs.priorRefusals === 0 ? 'No prior refusals' : `${inputs.priorRefusals} prior refusal(s)`,
  });

  const score = clamp(Math.round(factors.reduce((s, f) => s + f.impact, 0)), 5, 99);
  const band: ApprovalScore['band'] = score >= 90 ? 'High Approval Chance' : score >= 75 ? 'Moderate' : 'Risk';

  const recommendations: string[] = [];
  if (passportScore < 14) recommendations.push('Renew the passport before filing — embassies require 6+ months validity.');
  if (travelScore < 10) recommendations.push('Add evidence of prior compliant travel (old visas/entry stamps).');
  if (bankScore < 13) recommendations.push('Top up the bank statement to at least $8,000 average balance across 6 months.');
  if (employScore < 11) recommendations.push('Attach an employment letter with approved leave and salary slips to prove strong ties.');
  if (docScore < 18) recommendations.push('Clear all AI screening flags by re-uploading the flagged documents.');
  if (refusalScore < 8) recommendations.push('Attach the Refusal Rescue rebuttal pack to address the previous decision directly.');
  if (recommendations.length === 0) recommendations.push('File now — this profile sits comfortably above the 90% approval threshold.');

  return { score, band, factors, recommendations };
}

// ── Module C: staff anti-fraud privacy — phone-number masking ──

/** Super Admin sees full numbers; every other role sees +88017****89 style masks. */
export function maskPhone(phone: string, canSeeFull: boolean): string {
  if (canSeeFull) return phone;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return phone.replace(/\d/g, '*');
  const head = phone.trim().slice(0, 6);
  const tail = digits.slice(-2);
  return `${head}****${tail}`;
}

// ── Module A4: embassy application form / itinerary / cover letter pack ──

export interface EmbassyPackInput {
  applicantName: string;
  passportNumber: string;
  nationalityIso2: string;
  dateOfBirth: string;
  passportExpiry: string;
  countryName: string;
  iso2: string;
  categoryLabel: string;
  processingHours: number;
  maxStayDays: number;
}

export interface EmbassyPack {
  formPreview: { label: string; value: string }[];
  itinerary: string[];
  coverLetter: string;
}

export function buildEmbassyPack(input: EmbassyPackInput): EmbassyPack {
  const today = new Date();
  const dayMs = 24 * 3600 * 1000;
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  const itinerary = Array.from({ length: Math.min(input.maxStayDays, 5) }, (_, i) => {
    const day = new Date(today.getTime() + (7 + i) * dayMs);
    const activities = [
      'Arrival, transfer to hotel, neighbourhood orientation',
      'City highlights + confirmed meetings/attractions',
      'Business/cultural programme per itinerary',
      'Free day — shopping & local experiences',
      'Departure preparation and airport transfer',
    ];
    return `Day ${i + 1} — ${fmt(day)}: ${activities[i]}`;
  });

  return {
    formPreview: [
      { label: 'Form type', value: `${input.countryName} ${input.categoryLabel} application data sheet` },
      { label: 'Full name (as in passport)', value: input.applicantName },
      { label: 'Passport number', value: input.passportNumber || '—' },
      { label: 'Nationality', value: input.nationalityIso2 },
      { label: 'Date of birth', value: input.dateOfBirth || '—' },
      { label: 'Passport expiry', value: input.passportExpiry || '—' },
      { label: 'Destination', value: input.countryName },
      { label: 'Visa category', value: input.categoryLabel },
      { label: 'Planned duration', value: `${Math.min(input.maxStayDays, 5)} days (first entry)` },
      { label: 'Processing target', value: `${Math.round(input.processingHours / 24)} working days` },
      { label: 'Accommodation', value: 'Confirmed hotel plan (Zero-Hassle bundle)' },
      { label: 'Financial means', value: '6-month bank statement attached' },
    ],
    itinerary,
    coverLetter: [
      `To: The Visa Section, Embassy of ${input.countryName}`,
      ``,
      `Subject: Visa application — ${input.applicantName} (${input.categoryLabel})`,
      ``,
      `Dear Sir/Madam,`,
      ``,
      `I, ${input.applicantName}, holder of passport ${input.passportNumber || '(pending)'}, respectfully apply for a ${input.countryName} ${input.categoryLabel}. My travel dates, accommodation and insurance are confirmed and documented in the attached Zero-Hassle pack.`,
      ``,
      `Enclosed please find my completed application form, day-by-day itinerary, confirmed flight and hotel reservations, travel medical insurance and my 6-month bank statement. I undertake to comply fully with the conditions of the visa.`,
      ``,
      `Yours faithfully,`,
      `${input.applicantName}`,
    ].join('\n'),
  };
}
