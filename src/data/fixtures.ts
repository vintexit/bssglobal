/**
 * fixtures — DEMO DATA ONLY. NOT LIVE. NOT PRODUCTION.
 * ═══════════════════════════════════════════════════════════
 * ⚠️  Every metric in this file (revenue, attendance, call
 *     telemetry, approval rates) is SIMULATED demo content for
 *     local development and tests. Nothing here is read from a
 *     live API. The `apiGateway` is the only consumer; swapping
 *     fixtures for FastAPI/Supabase responses should not change
 *     any component code.
 * ═══════════════════════════════════════════════════════════
 */

import type {
  AiVoiceAgent,
  AppUser,
  Application,
  AttendanceStatus,
  AutopilotTask,
  ComboDeal,
  Country,
  Department,
  FlightOffer,
  GatewayService,
  HandoffTicket,
  HotelOffer,
  OfficeConsultation,
  StaffAttendanceRecord,
  StaffRole,
  TranscriptLine,
  VisaCategory,
  VisaRule,
  VoiceCallLog,
  Region,
} from '@/types/ecosystem';

export const DEMO_NOTICE =
  'Simulated demo data — replaceable via src/services/apiGateway.ts without touching UI code.';

export const FIXTURE_NOW = '2026-12-16T10:30:00+06:00';
export const OFFICE_LOCATION = 'BSS Global HQ — Gulshan 2, Dhaka';

// ════════════════════════════════════════════════════════════
// 1. Users / Roles
// ════════════════════════════════════════════════════════════

export const FIXTURE_USERS: readonly AppUser[] = [
  {
    id: 'usr-001',
    fullName: 'Tanvir Ahmed',
    email: 'tanvir@bssglobal.com',
    role: 'super_admin',
    department: 'management',
    avatarColor: '#0B2545',
    createdAt: '2025-01-05T09:00:00+06:00',
  },
  {
    id: 'usr-002',
    fullName: 'Nadia Rahman',
    email: 'nadia@bssglobal.com',
    role: 'senior_manager',
    department: 'client_care',
    avatarColor: '#006CE4',
    createdAt: '2025-02-11T09:00:00+06:00',
  },
  {
    id: 'usr-003',
    fullName: 'Kamrul Hasan',
    email: 'kamrul@bssglobal.com',
    role: 'work_permit_b2b',
    department: 'work_permit_b2b',
    avatarColor: '#059669',
    createdAt: '2025-03-02T09:00:00+06:00',
  },
  {
    id: 'usr-004',
    fullName: 'Sadia Islam',
    email: 'sadia@bssglobal.com',
    role: 'visa_consultant',
    department: 'visa_ops',
    avatarColor: '#F97316',
    createdAt: '2025-06-17T09:00:00+06:00',
  },
];

// ════════════════════════════════════════════════════════════
// 2. Staff Attendance (20 staff, 18 present — dashboard radar)
// ════════════════════════════════════════════════════════════

interface AttendanceSeed {
  name: string;
  role: StaffRole;
  department: Department;
  status: AttendanceStatus;
  checkIn: string | null;
  withClient: boolean;
  files: number;
  conv: number;
}

const ATTENDANCE_SEEDS: readonly AttendanceSeed[] = [
  { name: 'Tanvir Ahmed', role: 'super_admin', department: 'management', status: 'present', checkIn: '2026-12-16T08:41:00+06:00', withClient: false, files: 6, conv: 0.72 },
  { name: 'Nadia Rahman', role: 'senior_manager', department: 'client_care', status: 'present', checkIn: '2026-12-16T08:55:00+06:00', withClient: true, files: 14, conv: 0.81 },
  { name: 'Kamrul Hasan', role: 'work_permit_b2b', department: 'work_permit_b2b', status: 'present', checkIn: '2026-12-16T09:02:00+06:00', withClient: true, files: 11, conv: 0.67 },
  { name: 'Sadia Islam', role: 'visa_consultant', department: 'visa_ops', status: 'present', checkIn: '2026-12-16T09:12:00+06:00', withClient: false, files: 9, conv: 0.74 },
  { name: 'Rakib Chowdhury', role: 'visa_consultant', department: 'visa_ops', status: 'present', checkIn: '2026-12-16T09:03:00+06:00', withClient: true, files: 8, conv: 0.69 },
  { name: 'Farhana Akter', role: 'visa_consultant', department: 'visa_ops', status: 'present', checkIn: '2026-12-16T09:20:00+06:00', withClient: false, files: 7, conv: 0.71 },
  { name: 'Imran Kabir', role: 'work_permit_b2b', department: 'work_permit_b2b', status: 'present', checkIn: '2026-12-16T08:47:00+06:00', withClient: false, files: 12, conv: 0.63 },
  { name: 'Sharmeen Parvin', role: 'senior_manager', department: 'client_care', status: 'present', checkIn: '2026-12-16T09:15:00+06:00', withClient: false, files: 10, conv: 0.77 },
  { name: 'Arif Billah', role: 'visa_consultant', department: 'visa_ops', status: 'late', checkIn: '2026-12-16T10:05:00+06:00', withClient: false, files: 5, conv: 0.58 },
  { name: 'Mehjabin Khan', role: 'visa_consultant', department: 'visa_ops', status: 'present', checkIn: '2026-12-16T08:58:00+06:00', withClient: false, files: 9, conv: 0.7 },
  { name: 'Touhid Hossain', role: 'work_permit_b2b', department: 'work_permit_b2b', status: 'present', checkIn: '2026-12-16T09:33:00+06:00', withClient: false, files: 6, conv: 0.61 },
  { name: 'Rumana Sultana', role: 'visa_consultant', department: 'client_care', status: 'present', checkIn: '2026-12-16T09:08:00+06:00', withClient: true, files: 13, conv: 0.79 },
  { name: 'Jahidul Alam', role: 'visa_consultant', department: 'ai_ops', status: 'present', checkIn: '2026-12-16T08:30:00+06:00', withClient: false, files: 4, conv: 0.66 },
  { name: 'Nusrat Jahan', role: 'visa_consultant', department: 'client_care', status: 'present', checkIn: '2026-12-16T09:41:00+06:00', withClient: false, files: 8, conv: 0.73 },
  { name: 'Sabbir Rahman', role: 'work_permit_b2b', department: 'work_permit_b2b', status: 'present', checkIn: '2026-12-16T08:52:00+06:00', withClient: false, files: 10, conv: 0.64 },
  { name: 'Aysha Siddika', role: 'visa_consultant', department: 'visa_ops', status: 'present', checkIn: '2026-12-16T09:27:00+06:00', withClient: false, files: 7, conv: 0.68 },
  { name: 'Moniruzzaman', role: 'senior_manager', department: 'management', status: 'present', checkIn: '2026-12-16T08:35:00+06:00', withClient: false, files: 5, conv: 0.8 },
  { name: 'Tasnim Ferdous', role: 'visa_consultant', department: 'client_care', status: 'on_leave', checkIn: null, withClient: false, files: 0, conv: 0.7 },
  { name: 'Shahriar Kabir', role: 'work_permit_b2b', department: 'work_permit_b2b', status: 'present', checkIn: '2026-12-16T09:19:00+06:00', withClient: false, files: 9, conv: 0.62 },
  { name: 'Rifat Jahan', role: 'visa_consultant', department: 'visa_ops', status: 'absent', checkIn: null, withClient: false, files: 3, conv: 0.55 },
];

export const FIXTURE_STAFF_ATTENDANCE: readonly StaffAttendanceRecord[] =
  ATTENDANCE_SEEDS.map((seed, i) => ({
    id: `att-${String(i + 1).padStart(3, '0')}`,
    userId: FIXTURE_USERS.find((u) => u.fullName === seed.name)?.id ?? `usr-x${i + 1}`,
    fullName: seed.name,
    role: seed.role,
    department: seed.department,
    status: seed.status,
    checkInAt: seed.checkIn,
    checkOutAt: null,
    withClientNow: seed.withClient,
    activeFileCount: seed.files,
    conversionRate: seed.conv,
  }));

export const FIXTURE_ATTENDANCE_SUMMARY = {
  present: 18,
  total: 20,
} as const;

// ════════════════════════════════════════════════════════════
// 3. Countries / Visa Rules (50+ destinations)
// ════════════════════════════════════════════════════════════

/** Shared document vocabulary — the single source of truth for required-doc wording. */
export const BANK_STATEMENT_MONTHS = 3;
export const bankStatementDocLabel = (): string => `Bank Statement (last ${BANK_STATEMENT_MONTHS} months)`;

const BASE_DOCS = [
  'Passport bio page (valid 6+ months)',
  'Recent passport-size photo (white background)',
  bankStatementDocLabel(),
  'Confirmed travel itinerary',
];
const BUSINESS_DOCS = [...BASE_DOCS, 'Invitation letter from host company', 'Company registration / trade license'];
const WORK_DOCS = [...BASE_DOCS, 'Employment contract / offer letter', 'Police clearance certificate', 'Medical fitness certificate'];

function docsFor(category: VisaCategory): string[] {
  if (category === 'work_employment') return [...WORK_DOCS];
  if (category === 'business') return [...BUSINESS_DOCS];
  return [...BASE_DOCS];
}

function badgesFor(category: VisaCategory, processingHours: number, approvalRate: number): string[] {
  const badges: string[] = [];
  if (processingHours <= 24) badges.push('Get Visa in 24 Hours');
  if (category === 'eta') badges.push('Instant ETA');
  if (approvalRate >= 0.99) badges.push('99%+ Approval');
  if (category === 'work_employment') badges.push('Work Permit Available');
  return badges;
}

function vr(
  category: VisaCategory,
  processingHours: number,
  validityDays: number,
  maxStayDays: number,
  feeUsd: number,
  approvalRate: number,
): VisaRule {
  return {
    category,
    processingHours,
    validityDays,
    maxStayDays,
    feeUsd,
    approvalRate,
    badges: badgesFor(category, processingHours, approvalRate),
    requiredDocs: docsFor(category),
  };
}

function country(iso2: string, name: string, flagEmoji: string, region: Region, visaRules: VisaRule[]): Country {
  return { id: `cty-${iso2.toLowerCase()}`, iso2, name, flagEmoji, region, visaRules };
}

export const FIXTURE_COUNTRIES: readonly Country[] = [
  // ── Europe ──────────────────────────────────────────────
  country('FR', 'France', '🇫🇷', 'Europe', [vr('e_visa', 48, 180, 90, 99, 0.98), vr('tourist', 120, 180, 90, 129, 0.96), vr('business', 96, 365, 90, 189, 0.95)]),
  country('DE', 'Germany', '🇩🇪', 'Europe', [vr('e_visa', 72, 180, 90, 109, 0.97), vr('work_employment', 240, 365, 180, 349, 0.92)]),
  country('IT', 'Italy', '🇮🇹', 'Europe', [vr('tourist', 96, 180, 90, 119, 0.96), vr('business', 72, 365, 90, 179, 0.95)]),
  country('ES', 'Spain', '🇪🇸', 'Europe', [vr('tourist', 120, 180, 90, 115, 0.97), vr('work_employment', 240, 365, 180, 339, 0.93)]),
  country('PT', 'Portugal', '🇵🇹', 'Europe', [vr('e_visa', 48, 180, 90, 89, 0.99), vr('work_employment', 216, 365, 180, 319, 0.94)]),
  country('NL', 'Netherlands', '🇳🇱', 'Europe', [vr('e_visa', 48, 180, 90, 95, 0.98), vr('business', 96, 365, 90, 185, 0.96)]),
  country('GR', 'Greece', '🇬🇷', 'Europe', [vr('tourist', 96, 180, 90, 105, 0.97), vr('e_visa', 24, 90, 30, 79, 0.99)]),
  country('CH', 'Switzerland', '🇨🇭', 'Europe', [vr('business', 120, 365, 90, 219, 0.95), vr('tourist', 144, 180, 90, 149, 0.94)]),
  country('SE', 'Sweden', '🇸🇪', 'Europe', [vr('e_visa', 72, 180, 90, 115, 0.97), vr('work_employment', 240, 365, 180, 359, 0.93)]),
  country('NO', 'Norway', '🇳🇴', 'Europe', [vr('tourist', 120, 180, 90, 125, 0.96), vr('work_employment', 240, 365, 180, 365, 0.92)]),
  country('DK', 'Denmark', '🇩🇰', 'Europe', [vr('e_visa', 48, 180, 90, 109, 0.98), vr('work_employment', 240, 365, 180, 355, 0.93)]),
  country('FI', 'Finland', '🇫🇮', 'Europe', [vr('e_visa', 72, 180, 90, 112, 0.97), vr('tourist', 120, 180, 90, 128, 0.96)]),
  country('PL', 'Poland', '🇵🇱', 'Europe', [vr('work_employment', 168, 365, 180, 279, 0.95), vr('tourist', 96, 180, 90, 99, 0.97)]),
  country('CZ', 'Czechia', '🇨🇿', 'Europe', [vr('e_visa', 48, 180, 90, 89, 0.98), vr('work_employment', 216, 365, 180, 309, 0.93)]),
  country('AT', 'Austria', '🇦🇹', 'Europe', [vr('tourist', 120, 180, 90, 125, 0.96), vr('business', 96, 365, 90, 195, 0.95)]),
  country('BE', 'Belgium', '🇧🇪', 'Europe', [vr('e_visa', 72, 180, 90, 105, 0.97), vr('business', 96, 365, 90, 185, 0.95)]),
  country('HU', 'Hungary', '🇭🇺', 'Europe', [vr('e_visa', 24, 90, 30, 69, 0.99), vr('work_employment', 192, 365, 180, 289, 0.94)]),
  country('RO', 'Romania', '🇷🇴', 'Europe', [vr('e_visa', 24, 90, 30, 59, 0.99), vr('work_employment', 192, 365, 180, 259, 0.94)]),
  country('BG', 'Bulgaria', '🇧🇬', 'Europe', [vr('e_visa', 24, 90, 30, 59, 0.99), vr('tourist', 96, 180, 90, 89, 0.97)]),
  country('HR', 'Croatia', '🇭🇷', 'Europe', [vr('tourist', 96, 180, 90, 95, 0.97), vr('e_visa', 48, 90, 30, 75, 0.98)]),
  country('SK', 'Slovakia', '🇸🇰', 'Europe', [vr('e_visa', 48, 180, 90, 79, 0.98), vr('work_employment', 216, 365, 180, 295, 0.93)]),
  country('SI', 'Slovenia', '🇸🇮', 'Europe', [vr('e_visa', 48, 180, 90, 79, 0.98), vr('tourist', 96, 180, 90, 95, 0.96)]),
  country('LT', 'Lithuania', '🇱🇹', 'Europe', [vr('work_employment', 192, 365, 180, 269, 0.94), vr('e_visa', 48, 180, 90, 75, 0.98)]),
  country('LV', 'Latvia', '🇱🇻', 'Europe', [vr('e_visa', 48, 180, 90, 72, 0.98), vr('tourist', 96, 180, 90, 89, 0.96)]),
  country('EE', 'Estonia', '🇪🇪', 'Europe', [vr('e_visa', 24, 180, 90, 69, 0.99), vr('business', 72, 365, 90, 159, 0.96)]),
  country('LU', 'Luxembourg', '🇱🇺', 'Europe', [vr('business', 96, 365, 90, 199, 0.95), vr('tourist', 120, 180, 90, 135, 0.95)]),
  country('MT', 'Malta', '🇲🇹', 'Europe', [vr('e_visa', 24, 180, 90, 65, 0.99), vr('work_employment', 216, 365, 180, 299, 0.93)]),
  country('CY', 'Cyprus', '🇨🇾', 'Europe', [vr('e_visa', 24, 90, 30, 59, 0.99), vr('tourist', 96, 180, 90, 89, 0.97)]),
  country('IS', 'Iceland', '🇮🇸', 'Europe', [vr('tourist', 144, 180, 90, 139, 0.95), vr('business', 120, 365, 90, 205, 0.94)]),
  country('UA', 'Ukraine', '🇺🇦', 'Europe', [vr('e_visa', 24, 90, 30, 49, 0.98), vr('tourist', 72, 180, 90, 79, 0.96)]),
  country('RS', 'Serbia', '🇷🇸', 'Europe', [vr('e_visa', 24, 90, 30, 45, 0.99), vr('tourist', 72, 180, 90, 75, 0.97)]),
  country('AL', 'Albania', '🇦🇱', 'Europe', [vr('eta', 12, 90, 30, 29, 0.99), vr('tourist', 72, 180, 90, 69, 0.97)]),
  country('ME', 'Montenegro', '🇲🇪', 'Europe', [vr('eta', 12, 90, 30, 25, 0.99), vr('tourist', 72, 180, 90, 65, 0.97)]),
  country('MK', 'North Macedonia', '🇲🇰', 'Europe', [vr('eta', 12, 90, 30, 25, 0.99), vr('tourist', 72, 180, 90, 62, 0.97)]),
  country('BA', 'Bosnia and Herzegovina', '🇧🇦', 'Europe', [vr('eta', 12, 90, 30, 29, 0.99), vr('tourist', 72, 180, 90, 69, 0.96)]),
  country('MD', 'Moldova', '🇲🇩', 'Europe', [vr('e_visa', 24, 90, 30, 39, 0.98), vr('tourist', 72, 180, 90, 59, 0.96)]),
  country('GE', 'Georgia', '🇬🇪', 'Europe', [vr('e_visa', 24, 180, 90, 35, 0.99), vr('work_employment', 168, 365, 180, 219, 0.94)]),
  country('AM', 'Armenia', '🇦🇲', 'Europe', [vr('eta', 12, 180, 90, 25, 0.99), vr('work_employment', 168, 365, 180, 205, 0.93)]),
  country('AZ', 'Azerbaijan', '🇦🇿', 'Europe', [vr('e_visa', 24, 90, 30, 45, 0.98), vr('business', 72, 180, 30, 119, 0.95)]),
  country('TR', 'Türkiye', '🇹🇷', 'Europe', [vr('e_visa', 24, 180, 90, 49, 0.99), vr('tourist', 72, 180, 90, 79, 0.97), vr('work_employment', 216, 365, 180, 279, 0.92)]),
  // ── UK ──────────────────────────────────────────────────
  country('GB', 'United Kingdom', '🇬🇧', 'UK', [vr('tourist', 168, 180, 180, 189, 0.95), vr('business', 120, 365, 180, 259, 0.94), vr('work_employment', 240, 730, 365, 459, 0.9)]),
  country('IE', 'Ireland', '🇮🇪', 'UK', [vr('e_visa', 96, 180, 90, 139, 0.96), vr('work_employment', 240, 730, 180, 399, 0.92)]),
  // ── Middle East ─────────────────────────────────────────
  country('AE', 'United Arab Emirates', '🇦🇪', 'Middle East', [vr('e_visa', 24, 60, 30, 89, 0.99), vr('tourist', 48, 90, 30, 119, 0.98), vr('business', 72, 30, 30, 179, 0.97)]),
  country('SA', 'Saudi Arabia', '🇸🇦', 'Middle East', [vr('e_visa', 24, 365, 90, 109, 0.99), vr('work_employment', 168, 730, 180, 329, 0.93)]),
  country('QA', 'Qatar', '🇶🇦', 'Middle East', [vr('eta', 12, 30, 30, 29, 0.99), vr('tourist', 48, 90, 30, 89, 0.98), vr('work_employment', 192, 730, 180, 349, 0.92)]),
  country('KW', 'Kuwait', '🇰🇼', 'Middle East', [vr('e_visa', 48, 90, 30, 79, 0.97), vr('work_employment', 192, 730, 180, 339, 0.92)]),
  country('BH', 'Bahrain', '🇧🇭', 'Middle East', [vr('e_visa', 24, 90, 30, 69, 0.98), vr('work_employment', 192, 730, 180, 319, 0.92)]),
  country('OM', 'Oman', '🇴🇲', 'Middle East', [vr('eta', 12, 30, 10, 25, 0.99), vr('tourist', 48, 90, 30, 79, 0.98)]),
  country('JO', 'Jordan', '🇯🇴', 'Middle East', [vr('e_visa', 24, 90, 30, 59, 0.98), vr('tourist', 72, 180, 30, 89, 0.96)]),
  country('LB', 'Lebanon', '🇱🇧', 'Middle East', [vr('e_visa', 48, 90, 30, 55, 0.96), vr('tourist', 96, 180, 30, 85, 0.94)]),
  country('EG', 'Egypt', '🇪🇬', 'Middle East', [vr('e_visa', 24, 90, 30, 39, 0.98), vr('tourist', 72, 180, 30, 69, 0.96), vr('work_employment', 192, 365, 180, 249, 0.91)]),
  // ── Asia ────────────────────────────────────────────────
  country('BD', 'Bangladesh', '🇧🇩', 'Asia', [vr('eta', 12, 30, 15, 9, 0.99), vr('business', 48, 90, 30, 49, 0.98)]),
  country('IN', 'India', '🇮🇳', 'Asia', [vr('e_visa', 24, 365, 90, 39, 0.98), vr('business', 72, 365, 180, 79, 0.96), vr('work_employment', 240, 730, 180, 289, 0.9)]),
  country('PK', 'Pakistan', '🇵🇰', 'Asia', [vr('e_visa', 48, 90, 30, 35, 0.96), vr('business', 96, 180, 30, 69, 0.94)]),
  country('LK', 'Sri Lanka', '🇱🇰', 'Asia', [vr('eta', 12, 180, 30, 29, 0.99), vr('tourist', 48, 90, 30, 49, 0.97)]),
  country('NP', 'Nepal', '🇳🇵', 'Asia', [vr('e_visa', 24, 90, 30, 25, 0.99), vr('tourist', 72, 180, 30, 45, 0.97)]),
  country('MY', 'Malaysia', '🇲🇾', 'Asia', [vr('eta', 12, 90, 30, 25, 0.99), vr('tourist', 48, 180, 30, 59, 0.98), vr('work_employment', 216, 730, 180, 319, 0.92)]),
  country('TH', 'Thailand', '🇹🇭', 'Asia', [vr('e_visa', 24, 180, 60, 45, 0.99), vr('tourist', 48, 90, 60, 55, 0.98), vr('work_employment', 240, 730, 180, 329, 0.9)]),
  country('SG', 'Singapore', '🇸🇬', 'Asia', [vr('eta', 12, 30, 30, 19, 0.99), vr('business', 48, 90, 30, 89, 0.98), vr('work_employment', 240, 730, 180, 399, 0.91)]),
  country('ID', 'Indonesia', '🇮🇩', 'Asia', [vr('e_visa', 24, 90, 30, 39, 0.98), vr('tourist', 48, 180, 60, 55, 0.97), vr('work_employment', 240, 730, 180, 335, 0.9)]),
  country('VN', 'Vietnam', '🇻🇳', 'Asia', [vr('e_visa', 24, 90, 30, 29, 0.99), vr('tourist', 48, 180, 30, 49, 0.98), vr('work_employment', 216, 365, 180, 299, 0.92)]),
  country('PH', 'Philippines', '🇵🇭', 'Asia', [vr('e_visa', 24, 90, 30, 29, 0.98), vr('tourist', 48, 180, 30, 49, 0.97), vr('work_employment', 216, 730, 180, 309, 0.91)]),
  country('KH', 'Cambodia', '🇰🇭', 'Asia', [vr('eta', 12, 90, 30, 19, 0.99), vr('tourist', 48, 90, 30, 39, 0.98)]),
  country('JP', 'Japan', '🇯🇵', 'Asia', [vr('tourist', 168, 90, 90, 139, 0.94), vr('business', 120, 365, 90, 199, 0.95), vr('work_employment', 240, 730, 365, 429, 0.89)]),
  country('KR', 'South Korea', '🇰🇷', 'Asia', [vr('e_visa', 72, 180, 90, 99, 0.97), vr('tourist', 120, 180, 90, 119, 0.96), vr('work_employment', 240, 730, 365, 415, 0.9)]),
  country('CN', 'China', '🇨🇳', 'Asia', [vr('tourist', 168, 180, 60, 149, 0.93), vr('business', 144, 365, 90, 219, 0.94)]),
  country('HK', 'Hong Kong', '🇭🇰', 'Asia', [vr('eta', 12, 180, 30, 19, 0.99), vr('business', 48, 365, 90, 99, 0.98), vr('work_employment', 240, 730, 180, 389, 0.92)]),
  // ── North America ───────────────────────────────────────
  country('US', 'United States', '🇺🇸', 'North America', [vr('tourist', 336, 730, 180, 219, 0.92), vr('business', 288, 730, 180, 239, 0.93), vr('work_employment', 360, 730, 365, 549, 0.88)]),
  country('CA', 'Canada', '🇨🇦', 'North America', [vr('eta', 24, 180, 180, 49, 0.97), vr('tourist', 240, 730, 180, 189, 0.93), vr('work_employment', 336, 730, 365, 499, 0.89)]),
  country('MX', 'Mexico', '🇲🇽', 'North America', [vr('e_visa', 48, 180, 90, 59, 0.97), vr('tourist', 96, 180, 90, 89, 0.96), vr('work_employment', 240, 365, 180, 329, 0.91)]),
  // ── Oceania ─────────────────────────────────────────────
  country('FJ', 'Fiji', '🇫🇯', 'Oceania', [vr('tourist', 72, 180, 90, 129, 0.96), vr('work_employment', 240, 365, 180, 399, 0.9)]),
  country('AU', 'Australia', '🇦🇺', 'Oceania', [vr('eta', 24, 365, 90, 29, 0.98), vr('tourist', 168, 365, 90, 169, 0.94), vr('work_employment', 336, 730, 365, 529, 0.9)]),
  country('NZ', 'New Zealand', '🇳🇿', 'Oceania', [vr('eta', 24, 180, 90, 25, 0.98), vr('tourist', 168, 365, 90, 159, 0.94), vr('work_employment', 336, 730, 365, 515, 0.9)]),
  // ── Africa ──────────────────────────────────────────────
  country('ZA', 'South Africa', '🇿🇦', 'Africa', [vr('e_visa', 48, 90, 30, 49, 0.97), vr('tourist', 96, 180, 90, 79, 0.96), vr('business', 96, 180, 90, 119, 0.95)]),
  country('KE', 'Kenya', '🇰🇪', 'Africa', [vr('eta', 12, 90, 30, 19, 0.99), vr('tourist', 72, 90, 30, 45, 0.97)]),
  country('MA', 'Morocco', '🇲🇦', 'Africa', [vr('e_visa', 48, 180, 30, 39, 0.98), vr('tourist', 96, 180, 90, 69, 0.96)]),
  country('NG', 'Nigeria', '🇳🇬', 'Africa', [vr('e_visa', 72, 90, 30, 45, 0.95), vr('business', 120, 180, 30, 99, 0.93)]),
];

// ════════════════════════════════════════════════════════════
// 6. AI Voice Agents / Skills
// ════════════════════════════════════════════════════════════

export const FIXTURE_VOICE_AGENTS: readonly AiVoiceAgent[] = [
  {
    id: 'agt-sara',
    codename: 'SARA',
    specialty: 'Europe/UK & e-Visa specialist',
    languages: ['bangla', 'english', 'arabic'],
    tone: 'warm',
    enabledSkills: ['instant_quoter', 'whatsapp_payment_link', 'office_qr_booker', 'smart_human_escalation'],
    status: 'live',
  },
  {
    id: 'agt-rafi',
    codename: 'RAFI',
    specialty: 'Work Permit & Foreign Employer B2B Contracts',
    languages: ['bangla', 'english', 'hindi'],
    tone: 'formal',
    enabledSkills: ['work_permit_b2b_initiator', 'instant_quoter', 'smart_human_escalation'],
    status: 'live',
  },
  {
    id: 'agt-tania',
    codename: 'TANIA',
    specialty: 'Document follow-up & office booking',
    languages: ['bangla', 'english'],
    tone: 'empathetic',
    enabledSkills: ['office_qr_booker', 'auto_fulfillment_trigger', 'smart_human_escalation'],
    status: 'live',
  },
  {
    id: 'agt-founder-twin',
    codename: 'Founder Twin',
    specialty: 'Owner voice-clone autopilot (supervised)',
    languages: ['bangla', 'english'],
    tone: 'concise',
    enabledSkills: ['smart_human_escalation'],
    status: 'training',
  },
];

// ════════════════════════════════════════════════════════════
// 7. Voice Call Logs (live call center cards)
// ════════════════════════════════════════════════════════════

const TRANSCRIPTS: Record<string, TranscriptLine[]> = {
  'call-001': [
    { speaker: 'ai', text: 'BSS Global, this is Sara. How can I help with your UK plans today?', atMs: 0 },
    { speaker: 'customer', text: 'I need a UK business visa for a conference in London next month.', atMs: 4200 },
    { speaker: 'ai', text: 'Perfect. Business visa fee is $259 all-inclusive with a 5-day processing window. Shall I hold a slot?', atMs: 9800 },
  ],
  'call-002': [
    { speaker: 'ai', text: 'Hello, Rafi here from BSS Global Work Permit desk. You were matched to a Polish employer.', atMs: 0 },
    { speaker: 'customer', text: 'Yes! What documents do I need for the Poland work permit?', atMs: 5100 },
    { speaker: 'ai', text: 'Contract, police clearance, and medical fitness. I will text the checklist and book your VFS prep.', atMs: 11200 },
  ],
  'call-003': [
    { speaker: 'ai', text: 'Hi, Tania from BSS Global. Your Dubai e-Visa is approved — shall I attach the flight reservation?', atMs: 0 },
    { speaker: 'customer', text: 'Amazing. Yes, and can you add a hotel near Deira for 4 nights?', atMs: 4600 },
    { speaker: 'ai', text: 'Done — combo total is $436 after the bundle discount. Sending the payment link now.', atMs: 10400 },
  ],
};

export const FIXTURE_CALL_LOGS: readonly VoiceCallLog[] = [
  {
    id: 'call-001',
    agentId: 'agt-sara',
    callerName: 'Nusrat Jahan',
    callerPhone: '+8801711000001',
    topic: 'UK Business Visa',
    status: 'active',
    startedAt: '2026-12-16T10:22:00+06:00',
    durationSeconds: 154,
    latencyMs: 340,
    transcript: TRANSCRIPTS['call-001'] ?? [],
  },
  {
    id: 'call-002',
    agentId: 'agt-rafi',
    callerName: 'Kamal Hossain',
    callerPhone: '+8801711000002',
    topic: 'Poland Work Permit',
    status: 'active',
    startedAt: '2026-12-16T10:19:00+06:00',
    durationSeconds: 328,
    latencyMs: 340,
    transcript: TRANSCRIPTS['call-002'] ?? [],
  },
  {
    id: 'call-003',
    agentId: 'agt-tania',
    callerName: 'Tariqul Islam',
    callerPhone: '+8801711000003',
    topic: 'Dubai e-Visa + Flight',
    status: 'active',
    startedAt: '2026-12-16T10:27:00+06:00',
    durationSeconds: 96,
    latencyMs: 340,
    transcript: TRANSCRIPTS['call-003'] ?? [],
  },
];

/** Simulated SIP telemetry for the call-center bar (DEMO). */
export const FIXTURE_CALL_TELEMETRY = {
  activeCalls: 874,
  capacity: 1000,
  avgLatencyMs: 340,
} as const;

// ════════════════════════════════════════════════════════════
// 8. Handoff Tickets
// ════════════════════════════════════════════════════════════

export const FIXTURE_HANDOFF_TICKETS: readonly HandoffTicket[] = [
  {
    id: 'tkt-001',
    callLogId: 'call-002',
    applicationId: null,
    department: 'work_permit_b2b',
    assignedUserId: 'usr-003',
    summary: 'Poland employer contract negotiation — verify wage threshold before VFS prep',
    notes: ['Employer sent draft contract via WhatsApp.', 'Awaiting salary confirmation.'],
    status: 'in_progress',
    escalated: false,
    createdAt: '2026-12-16T10:21:00+06:00',
    updatedAt: '2026-12-16T10:26:00+06:00',
  },
  {
    id: 'tkt-002',
    callLogId: 'call-001',
    applicationId: null,
    department: 'visa_ops',
    assignedUserId: 'usr-004',
    summary: 'UK business visa — client asked for expedited embassy appointment',
    notes: ['Conference date is Jan 12. Needs priority handling.'],
    status: 'open',
    escalated: true,
    createdAt: '2026-12-16T10:24:00+06:00',
    updatedAt: '2026-12-16T10:24:00+06:00',
  },
  {
    id: 'tkt-003',
    callLogId: 'call-003',
    applicationId: null,
    department: 'client_care',
    assignedUserId: 'usr-002',
    summary: 'Dubai combo upsell — confirm hotel near Deira & send payment link',
    notes: [],
    status: 'open',
    escalated: false,
    createdAt: '2026-12-16T10:29:00+06:00',
    updatedAt: '2026-12-16T10:29:00+06:00',
  },
];

// ════════════════════════════════════════════════════════════
// 9. Office Consultations
// ════════════════════════════════════════════════════════════

export const FIXTURE_OFFICE_CONSULTATIONS: readonly OfficeConsultation[] = [
  {
    id: 'off-001',
    clientUserId: 'cli-001',
    clientName: 'Rafiqul Alam',
    consultantUserId: 'usr-004',
    consultantName: 'Sadia Islam',
    slotStart: '2026-12-16T11:00:00+06:00',
    slotEnd: '2026-12-16T11:30:00+06:00',
    purpose: 'Schengen tourist visa document review',
    qrPass: {
      passCode: 'BSS-QR4T9K',
      consultantName: 'Sadia Islam',
      deskNumber: 'D-04',
      officeLocation: OFFICE_LOCATION,
      issuedAt: '2026-12-15T18:22:00+06:00',
    },
    preMeetingBrief: {
      budgetUsd: 1800,
      targetIso2: 'FR',
      verifiedDocs: ['Passport bio page', 'Bank statement'],
      phoneSummary: 'Wants a 12-day Paris + Switzerland trip in April.',
    },
    checkedInAt: null,
    createdAt: '2026-12-15T18:22:00+06:00',
  },
  {
    id: 'off-002',
    clientUserId: 'cli-002',
    clientName: 'Marzia Chowdhury',
    consultantUserId: 'usr-003',
    consultantName: 'Kamrul Hasan',
    slotStart: '2026-12-16T14:30:00+06:00',
    slotEnd: '2026-12-16T15:00:00+06:00',
    purpose: 'Poland work permit — worker screening & VFS prep',
    qrPass: {
      passCode: 'BSS-QR8M2P',
      consultantName: 'Kamrul Hasan',
      deskNumber: 'D-07',
      officeLocation: OFFICE_LOCATION,
      issuedAt: '2026-12-15T20:05:00+06:00',
    },
    preMeetingBrief: {
      budgetUsd: 2600,
      targetIso2: 'PL',
      verifiedDocs: ['Passport bio page', 'Employment contract draft', 'Medical fitness'],
      phoneSummary: 'Employer in Wroclaw confirmed; needs contract attestation.',
    },
    checkedInAt: null,
    createdAt: '2026-12-15T20:05:00+06:00',
  },
];

// ════════════════════════════════════════════════════════════
// Revenue baselines (DEMO — see DEMO_NOTICE above)
// ════════════════════════════════════════════════════════════

export const FIXTURE_REVENUE_BASE = {
  today: { baseGrossUsd: 164800, staffSalaryUsd: 22000, aiVendorCostUsd: 8400, b2bFulfillmentCostUsd: 8000 },
  week: { baseGrossUsd: 712500, staffSalaryUsd: 110000, aiVendorCostUsd: 42000, b2bFulfillmentCostUsd: 39500 },
  month: { baseGrossUsd: 2140000, staffSalaryUsd: 440000, aiVendorCostUsd: 168000, b2bFulfillmentCostUsd: 158000 },
} as const;

// ════════════════════════════════════════════════════════════
// Seeded in-flight applications (My Trips pizza tracker)
// ════════════════════════════════════════════════════════════

export const FIXTURE_APPLICATIONS: readonly Application[] = [
  {
    id: 'BSS-90421',
    kind: 'combo',
    clientUserId: 'cli-001',
    clientName: 'Rafiqul Alam',
    targetIso2: 'GB',
    targetCountryName: 'United Kingdom',
    category: 'tourist',
    status: 'embassy_scheduled',
    applicant: {
      fullName: 'Rafiqul Alam',
      passportNumber: 'BD1234567',
      nationalityIso2: 'BD',
      dateOfBirth: '1988-09-21',
      passportExpiry: '2029-06-30',
    },
    breakdown: {
      lines: [
        { label: 'Government visa fee', amountUsd: 189 },
        { label: 'BSS concierge service fee', amountUsd: 49 },
        { label: 'Zero-Hassle travel pack', amountUsd: 137 },
        { label: 'Flight + hotel bundle', amountUsd: 1240 },
      ],
      subtotalUsd: 1615,
      discountUsd: 129.2,
      totalUsd: 1485.8,
      currency: 'USD',
    },
    milestones: [
      { key: 'docs_verified', label: 'Docs Verified', completedAt: '2026-12-11T10:12:00+06:00' },
      { key: 'travel_docs_issued', label: 'Travel Docs Issued', completedAt: '2026-12-13T15:40:00+06:00' },
      { key: 'embassy_scheduled', label: 'Embassy/VFS Scheduled', completedAt: '2026-12-15T09:05:00+06:00' },
      { key: 'visa_approved', label: 'Visa Approved', completedAt: null },
    ],
    createdAt: '2026-12-10T11:00:00+06:00',
    updatedAt: '2026-12-15T09:05:00+06:00',
  },
  {
    id: 'BSS-90422',
    kind: 'visa',
    clientUserId: 'cli-002',
    clientName: 'Kamal Hossain',
    targetIso2: 'PL',
    targetCountryName: 'Poland',
    category: 'work_employment',
    status: 'travel_docs_issued',
    applicant: {
      fullName: 'Kamal Hossain',
      passportNumber: 'BW7654321',
      nationalityIso2: 'BD',
      dateOfBirth: '1994-02-08',
      passportExpiry: '2031-11-12',
    },
    breakdown: {
      lines: [
        { label: 'Government visa fee', amountUsd: 279 },
        { label: 'BSS concierge service fee', amountUsd: 49 },
        { label: 'Certified translation (3 docs)', amountUsd: 54 },
        { label: 'Legalization & attestation', amountUsd: 65 },
      ],
      subtotalUsd: 447,
      discountUsd: 0,
      totalUsd: 447,
      currency: 'USD',
    },
    milestones: [
      { key: 'docs_verified', label: 'Docs Verified', completedAt: '2026-12-12T13:30:00+06:00' },
      { key: 'travel_docs_issued', label: 'Travel Docs Issued', completedAt: '2026-12-15T16:20:00+06:00' },
      { key: 'embassy_scheduled', label: 'Embassy/VFS Scheduled', completedAt: null },
      { key: 'visa_approved', label: 'Visa Approved', completedAt: null },
    ],
    createdAt: '2026-12-12T09:45:00+06:00',
    updatedAt: '2026-12-15T16:20:00+06:00',
  },
];

// ════════════════════════════════════════════════════════════
// Travel inventory — Flights & Hotels hub (DEMO)
// ════════════════════════════════════════════════════════════

export const FIXTURE_FLIGHTS: readonly FlightOffer[] = [
  { id: 'flt-001', airline: 'Emirates', flightNumber: 'EK585', fromCode: 'DAC', toIso2: 'AE', toCity: 'Dubai', departTime: '03:35', arriveTime: '07:05', durationHours: 5.5, stops: 0, cabin: 'Economy', priceUsd: 412 },
  { id: 'flt-002', airline: 'Biman Bangladesh', flightNumber: 'BG147', fromCode: 'DAC', toIso2: 'AE', toCity: 'Dubai', departTime: '10:20', arriveTime: '14:10', durationHours: 5.8, stops: 0, cabin: 'Economy', priceUsd: 338 },
  { id: 'flt-003', airline: 'Qatar Airways', flightNumber: 'QR639', fromCode: 'DAC', toIso2: 'QA', toCity: 'Doha', departTime: '04:15', arriveTime: '07:05', durationHours: 4.8, stops: 0, cabin: 'Business', priceUsd: 1120 },
  { id: 'flt-004', airline: 'Turkish Airlines', flightNumber: 'TK711', fromCode: 'DAC', toIso2: 'TR', toCity: 'Istanbul', departTime: '21:40', arriveTime: '07:15', durationHours: 9.6, stops: 0, cabin: 'Economy', priceUsd: 566 },
  { id: 'flt-005', airline: 'Biman Bangladesh', flightNumber: 'BG201', fromCode: 'DAC', toIso2: 'GB', toCity: 'London', departTime: '22:30', arriveTime: '06:15', durationHours: 10.8, stops: 1, cabin: 'Economy', priceUsd: 824 },
  { id: 'flt-006', airline: 'Malaysia Airlines', flightNumber: 'MH196', fromCode: 'DAC', toIso2: 'MY', toCity: 'Kuala Lumpur', departTime: '14:55', arriveTime: '22:20', durationHours: 5.4, stops: 0, cabin: 'Premium Economy', priceUsd: 388 },
  { id: 'flt-007', airline: 'Thai Airways', flightNumber: 'TG338', fromCode: 'DAC', toIso2: 'TH', toCity: 'Bangkok', departTime: '01:25', arriveTime: '07:10', durationHours: 5.75, stops: 0, cabin: 'Economy', priceUsd: 352 },
  { id: 'flt-008', airline: 'Saudia', flightNumber: 'SV803', fromCode: 'DAC', toIso2: 'SA', toCity: 'Jeddah', departTime: '16:10', arriveTime: '21:05', durationHours: 6.9, stops: 0, cabin: 'Economy', priceUsd: 498 },
];

export const FIXTURE_HOTELS: readonly HotelOffer[] = [
  { id: 'htl-001', name: 'Rove Downtown', city: 'Dubai', toIso2: 'AE', rating: 4.6, reviewCount: 2841, pricePerNightUsd: 82, tags: ['Burj view', 'Free cancellation'], imageUrl: '/hotels/hotel-dubai.jpg' },
  { id: 'htl-002', name: 'Hyatt Regency Doha', city: 'Doha', toIso2: 'QA', rating: 4.7, reviewCount: 1923, pricePerNightUsd: 118, tags: ['Corniche', 'Breakfast included'], imageUrl: '/hotels/hotel-doha.jpg' },
  { id: 'htl-003', name: 'Radisson Blu Şişli', city: 'Istanbul', toIso2: 'TR', rating: 4.5, reviewCount: 3120, pricePerNightUsd: 74, tags: ['City center', 'Spa'], imageUrl: '/hotels/hotel-istanbul.jpg' },
  { id: 'htl-004', name: 'Park Plaza Westminster', city: 'London', toIso2: 'GB', rating: 4.4, reviewCount: 5211, pricePerNightUsd: 164, tags: ['Near VFS', 'Family rooms'], imageUrl: '/hotels/hotel-london.jpg' },
  { id: 'htl-005', name: 'Sheraton Imperial', city: 'Kuala Lumpur', toIso2: 'MY', rating: 4.5, reviewCount: 2670, pricePerNightUsd: 68, tags: ['Pool', 'Halal breakfast'], imageUrl: '/hotels/hotel-kualalumpur.jpg' },
  { id: 'htl-006', name: 'Grande Centre Point', city: 'Bangkok', toIso2: 'TH', rating: 4.7, reviewCount: 4402, pricePerNightUsd: 71, tags: ['Ratchathewi', 'Rooftop pool'], imageUrl: '/hotels/hotel-bangkok.jpg' },
  { id: 'htl-007', name: 'Swissôtel Al Maqam', city: 'Makkah', toIso2: 'SA', rating: 4.6, reviewCount: 1802, pricePerNightUsd: 96, tags: ['Haram shuttle', 'Family'], imageUrl: '/hotels/hotel-makkah.jpg' },
];

export const FIXTURE_COMBOS: readonly ComboDeal[] = [
  { id: 'cmb-uae', iso2: 'AE', countryName: 'United Arab Emirates', flagEmoji: '🇦🇪', category: 'e_visa', airline: 'Emirates', hotelName: 'Rove Downtown', nights: 4, flightUsd: 412, promoBadge: 'Get Visa in 24h', highlight: 'Visa + Flight + Hotel + Travel Insurance' },
  { id: 'cmb-th', iso2: 'TH', countryName: 'Thailand', flagEmoji: '🇹🇭', category: 'e_visa', airline: 'Thai Airways', hotelName: 'Grande Centre Point', nights: 5, flightUsd: 352, promoBadge: 'Instant e-Visa', highlight: 'Beach season special' },
  { id: 'cmb-my', iso2: 'MY', countryName: 'Malaysia', flagEmoji: '🇲🇾', category: 'eta', airline: 'Malaysia Airlines', hotelName: 'Sheraton Imperial', nights: 4, flightUsd: 388, promoBadge: 'Instant ETA', highlight: 'Family-friendly all-inclusive' },
  { id: 'cmb-gb', iso2: 'GB', countryName: 'United Kingdom', flagEmoji: '🇬🇧', category: 'tourist', airline: 'Biman Bangladesh', hotelName: 'Park Plaza Westminster', nights: 6, flightUsd: 824, promoBadge: '99%+ Approval', highlight: 'London + VFS-ready itinerary' },
  { id: 'cmb-sa', iso2: 'SA', countryName: 'Saudi Arabia', flagEmoji: '🇸🇦', category: 'e_visa', airline: 'Saudia', hotelName: 'Swissôtel Al Maqam', nights: 5, flightUsd: 498, promoBadge: 'Umrah-ready', highlight: 'Visa + transport + hotel package' },
];

// ════════════════════════════════════════════════════════════
// Founder voice-clone autopilot feed (DEMO — compliance-labelled)
// ════════════════════════════════════════════════════════════

export const FIXTURE_AUTOPILOT_TASKS: readonly AutopilotTask[] = [
  { id: 'apt-001', title: 'Called Polish employer (Wrocław)', detail: 'Wage threshold confirmed above legal minimum — contract ready for attestation.', at: '02:14', status: 'done', disclosure: 'Auto-disclosure played: "This is an AI assistant calling on behalf of BSS Global."' },
  { id: 'apt-002', title: 'Assigned morning follow-ups', detail: '6 tasks routed to staff: 3 visa docs, 2 B2B contracts, 1 VIP callback.', at: '04:30', status: 'done', disclosure: 'Internal staff briefing — no external calls placed.' },
  { id: 'apt-003', title: 'VIP client update — Nusrat Jahan', detail: 'UK business visa slot options summarized and sent over WhatsApp.', at: '06:02', status: 'done', disclosure: 'Auto-disclosure played with client consent on file.' },
  { id: 'apt-004', title: 'Following up with foreign employers', detail: '2 B2B employers in Poland & Portugal — quoting updated worker packages.', at: 'now', status: 'running', disclosure: 'Auto-disclosure played at call start; supervisor listening.' },
  { id: 'apt-005', title: 'Embassy slot sweep (VFS Dhaka)', detail: 'Queued for 08:00 — checks Schengen appointment availability.', at: '08:00', status: 'queued', disclosure: 'No human impersonation — voice states it is AI.' },
];

// ════════════════════════════════════════════════════════════
// API & SIP gateway registry (DEMO — all stubbed, ready to wire)
// ════════════════════════════════════════════════════════════

export const FIXTURE_GATEWAY_SERVICES: readonly GatewayService[] = [
  { id: 'supabase', name: 'Supabase PostgreSQL + pgvector RAG', category: 'Database', envVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'], status: 'schema_ready' },
  { id: 'sip', name: 'Twilio / Telnyx SIP Trunk (1,000 ch)', category: 'Telephony', envVars: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER'], status: 'stubbed' },
  { id: 'livekit', name: 'LiveKit WebRTC Media Plane', category: 'Telephony', envVars: ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'], status: 'stubbed' },
  { id: 'elevenlabs', name: 'ElevenLabs Voice Clone', category: 'Voice AI', envVars: ['ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID_FOUNDER'], status: 'stubbed' },
  { id: 'deepgram', name: 'Deepgram Nova-3 STT', category: 'Voice AI', envVars: ['DEEPGRAM_API_KEY'], status: 'stubbed' },
  { id: 'llm', name: 'OpenAI / Anthropic LLM Brains', category: 'LLM', envVars: ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY'], status: 'stubbed' },
  { id: 'amadeus', name: 'Amadeus / Duffel Flight & Hotel', category: 'Travel', envVars: ['AMADEUS_CLIENT_ID', 'AMADEUS_CLIENT_SECRET'], status: 'stubbed' },
  { id: 'allianz', name: 'Allianz Travel Insurance API', category: 'Insurance', envVars: ['ALLIANZ_API_KEY'], status: 'stubbed' },
  { id: 'payments', name: 'SSLCommerz / Stripe Payments', category: 'Payments', envVars: ['SSLCOMMERZ_STORE_ID', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'], status: 'stubbed' },
  { id: 'whatsapp', name: 'WhatsApp Cloud API', category: 'Messaging', envVars: ['WHATSAPP_CLOUD_API_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'], status: 'stubbed' },
];

// ════════════════════════════════════════════════════════════
// AI concierge canned replies (chat + voice demo)
// ════════════════════════════════════════════════════════════

export const FIXTURE_CONCIERGE_REPLIES: readonly { match: string[]; reply: string }[] = [
  { match: ['visa', 'e-visa', 'eta'], reply: 'Happy to help! Our e-Visa processing starts at 24 hours with a 99%+ approval record. Tell me your destination and travel dates and I will prepare a zero-hassle quote.' },
  { match: ['flight', 'fly', 'ticket'], reply: 'We hold confirmed flight reservations for visa files and full ticketing for combo packages — economy fares to Dubai currently start around $338.' },
  { match: ['hotel', 'stay', 'accommodation'], reply: 'Accommodation is included in every Zero-Hassle package — free cancellation options in Dubai from $82/night.' },
  { match: ['price', 'cost', 'fee', 'how much'], reply: 'Transparent all-inclusive pricing: government fee + our $49 concierge service fee. The full breakdown is shown before you pay — no hidden charges.' },
  { match: ['work', 'permit', 'job', 'employer'], reply: 'For work & employment permits, my colleague Rafi handles employer contracts and worker screening end-to-end. Shall I connect you?' },
  { match: ['insurance'], reply: 'Every package includes embassy-approved travel medical insurance with €30,000 cover, issued in your file automatically.' },
  { match: ['office', 'appointment', 'visit'], reply: 'You can book an in-person consultation in under a minute — you will get a VIP QR Entry Pass with your consultant name and desk number.' },
];
