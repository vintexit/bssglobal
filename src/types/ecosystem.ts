/**
 * BSS Global — Ecosystem Domain Types
 * ─────────────────────────────────────────────────────────────
 * Strong interfaces for the 9 core entities shared across all
 * three portals (Client · Super Admin · AI Call & RBAC Cockpit).
 * Each entity maps 1:1 to a Supabase table in
 * `supabase/migrations/001_initial_schema_and_rls.sql`.
 */

/** ISO-8601 timestamp string, e.g. `2026-12-16T09:12:00+06:00`. */
export type IsoTimestamp = string;

// ════════════════════════════════════════════════════════════
// 1. Users / Roles  →  `users`
// ════════════════════════════════════════════════════════════

export type PortalId = 'client' | 'admin' | 'cockpit';

export type StaffRole =
  | 'super_admin'
  | 'senior_manager'
  | 'work_permit_b2b'
  | 'visa_consultant';

export type Department =
  | 'management'
  | 'client_care'
  | 'work_permit_b2b'
  | 'visa_ops'
  | 'ai_ops';

export interface AppUser {
  id: string;
  fullName: string;
  email: string;
  role: StaffRole;
  department: Department;
  avatarColor: string;
  createdAt: IsoTimestamp;
}

/** Gated actions across the three portals (enforced by apiGateway + SQL RLS). */
export type Permission =
  | 'view_financials'
  | 'manage_staff_access'
  | 'view_api_gateway'
  | 'edit_ai_skills'
  | 'sync_visa_laws'
  | 'resolve_handoff'
  | 'view_all_handoffs'
  | 'view_department_handoffs'
  | 'listen_live'
  | 'whisper_to_ai'
  | 'warm_transfer'
  | 'book_office_slot';

// ════════════════════════════════════════════════════════════
// 2. Staff Attendance  →  `staff_attendance`
// ════════════════════════════════════════════════════════════

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'on_leave';

export interface StaffAttendanceRecord {
  id: string;
  userId: string;
  fullName: string;
  role: StaffRole;
  department: Department;
  status: AttendanceStatus;
  checkInAt: IsoTimestamp | null;
  checkOutAt: IsoTimestamp | null;
  /** True while the staff member is physically with a client right now. */
  withClientNow: boolean;
  activeFileCount: number;
  /** 0..1 */
  conversionRate: number;
}

// ════════════════════════════════════════════════════════════
// 3. Countries / Visa Rules  →  `countries`
// ════════════════════════════════════════════════════════════

export type VisaCategory =
  | 'e_visa'
  | 'eta'
  | 'tourist'
  | 'business'
  | 'work_employment';

export type Region =
  | 'Europe'
  | 'UK'
  | 'Middle East'
  | 'Asia'
  | 'North America'
  | 'Oceania'
  | 'Africa';

export interface VisaRule {
  category: VisaCategory;
  /** Wall-clock hours for the headline processing promise. */
  processingHours: number;
  validityDays: number;
  maxStayDays: number;
  feeUsd: number;
  /** 0..1 historical approval rate. */
  approvalRate: number;
  badges: string[];
  requiredDocs: string[];
}

export interface Country {
  id: string;
  iso2: string;
  name: string;
  flagEmoji: string;
  region: Region;
  visaRules: VisaRule[];
}

// ════════════════════════════════════════════════════════════
// 4. Applications / Bookings  →  `applications`
// ════════════════════════════════════════════════════════════

export type BookingKind = 'visa' | 'flight' | 'hotel' | 'combo';

export type ApplicationStatus =
  | 'docs_pending'
  | 'docs_verified'
  | 'travel_docs_issued'
  | 'embassy_scheduled'
  | 'visa_approved'
  | 'delivered'
  | 'rejected';

export interface ApplicantProfile {
  fullName: string;
  passportNumber: string;
  nationalityIso2: string;
  dateOfBirth: string;
  passportExpiry: string;
}

export interface PriceLine {
  label: string;
  amountUsd: number;
}

export interface PriceBreakdown {
  lines: PriceLine[];
  subtotalUsd: number;
  discountUsd: number;
  totalUsd: number;
  currency: 'USD';
}

export interface Milestone {
  key: string;
  label: string;
  completedAt: IsoTimestamp | null;
}

export interface Application {
  id: string;
  kind: BookingKind;
  clientUserId: string;
  clientName: string;
  targetIso2: string;
  targetCountryName: string;
  category: VisaCategory | null;
  status: ApplicationStatus;
  applicant: ApplicantProfile;
  breakdown: PriceBreakdown;
  milestones: Milestone[];
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

// ════════════════════════════════════════════════════════════
// 5. Auto-Fulfillment Assets  →  `fulfillment_assets`
// ════════════════════════════════════════════════════════════

export type FulfillmentAssetKind =
  | 'flight_reservation'
  | 'hotel_voucher'
  | 'medical_insurance'
  | 'travel_itinerary'
  | 'cover_letter'
  | 'certified_translation'
  | 'legalization'
  | 'evisa_pdf';

export interface FulfillmentAsset {
  id: string;
  applicationId: string;
  kind: FulfillmentAssetKind;
  title: string;
  voucherRef: string;
  /** Stub preview link until the PDF service is wired. */
  previewUrl: string;
  issuedAt: IsoTimestamp;
}

// ════════════════════════════════════════════════════════════
// 6. AI Voice Agents / Skills  →  `voice_agents`
// ════════════════════════════════════════════════════════════

export type AgentSkillId =
  | 'instant_quoter'
  | 'whatsapp_payment_link'
  | 'auto_fulfillment_trigger'
  | 'work_permit_b2b_initiator'
  | 'office_qr_booker'
  | 'smart_human_escalation';

export type VoiceLanguage = 'bangla' | 'english' | 'arabic' | 'hindi';

export type ConversationTone = 'warm' | 'formal' | 'concise' | 'empathetic';

export interface AiVoiceAgent {
  id: string;
  codename: string;
  specialty: string;
  languages: VoiceLanguage[];
  tone: ConversationTone;
  enabledSkills: AgentSkillId[];
  status: 'live' | 'training' | 'paused';
}

// ════════════════════════════════════════════════════════════
// 7. Voice Call Logs  →  `voice_call_logs`
// ════════════════════════════════════════════════════════════

export type CallStatus =
  | 'queued'
  | 'ringing'
  | 'in-progress'
  | 'active'
  | 'on_hold'
  | 'transferring'
  | 'completed'
  | 'ended'
  | 'busy'
  | 'failed'
  | 'no-answer'
  | 'canceled';

export interface TranscriptLine {
  speaker: 'ai' | 'customer' | 'staff';
  text: string;
  /** Milliseconds offset from call start. */
  atMs: number;
}

export interface VoiceCallLog {
  id: string;
  agentId: string;
  agentName?: string;
  callerName: string;
  callerPhone: string;
  topic: string;
  status: CallStatus;
  startedAt: IsoTimestamp;
  durationSeconds: number;
  latencyMs: number;
  transcript: TranscriptLine[];
  /** Call history: who rang whom, why, how it ended and where the audio is. */
  direction?: 'inbound' | 'outbound';
  purpose?: string;
  outcome?: string;
  endedAt?: IsoTimestamp;
  fromNumber?: string;
  toNumber?: string;
  recordingUrl?: string;
  recordingDurationSeconds?: number;
}

// ════════════════════════════════════════════════════════════
// 8. Handoff Tickets  →  `handoff_tickets`
// ════════════════════════════════════════════════════════════

export type HandoffStatus = 'open' | 'in_progress' | 'resolved' | 'handed_back';

export interface HandoffTicket {
  id: string;
  callLogId: string | null;
  applicationId: string | null;
  department: Department;
  assignedUserId: string | null;
  summary: string;
  notes: string[];
  status: HandoffStatus;
  escalated: boolean;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

// ════════════════════════════════════════════════════════════
// 9. Office Consultations  →  `office_consultations`
// ════════════════════════════════════════════════════════════

export interface QrEntryPass {
  passCode: string;
  consultantName: string;
  deskNumber: string;
  officeLocation: string;
  issuedAt: IsoTimestamp;
}

export interface PreMeetingBrief {
  budgetUsd: number;
  targetIso2: string;
  verifiedDocs: string[];
  phoneSummary: string;
}

export interface OfficeConsultation {
  id: string;
  clientUserId: string;
  clientName: string;
  consultantUserId: string;
  consultantName: string;
  slotStart: IsoTimestamp;
  slotEnd: IsoTimestamp;
  purpose: string;
  qrPass: QrEntryPass;
  preMeetingBrief: PreMeetingBrief;
  checkedInAt: IsoTimestamp | null;
  createdAt: IsoTimestamp;
}

// ════════════════════════════════════════════════════════════
// Revenue snapshot (Super Admin dashboard projection)
// ════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════
// UI theme (Super Admin + Cockpit glass; Client stays daylight)
// ════════════════════════════════════════════════════════════

export type Theme = 'light' | 'dark';

// ════════════════════════════════════════════════════════════
// Travel inventory (Flights & Hotels hub — ShareTrip-style)
// ════════════════════════════════════════════════════════════

export interface FlightOffer {
  id: string;
  airline: string;
  flightNumber: string;
  fromCode: string;
  toIso2: string;
  toCity: string;
  departTime: string;
  arriveTime: string;
  durationHours: number;
  stops: number;
  cabin: 'Economy' | 'Premium Economy' | 'Business';
  priceUsd: number;
}

export interface HotelOffer {
  id: string;
  name: string;
  city: string;
  toIso2: string;
  rating: number;
  reviewCount: number;
  pricePerNightUsd: number;
  tags: string[];
  /** Local verified photo asset under /public/hotels/. */
  imageUrl: string;
}

export interface ComboDeal {
  id: string;
  iso2: string;
  countryName: string;
  flagEmoji: string;
  category: VisaCategory;
  airline: string;
  hotelName: string;
  nights: number;
  flightUsd: number;
  promoBadge: string;
  highlight: string;
}

// ════════════════════════════════════════════════════════════
// Founder voice-clone autopilot (compliance-gated, admin)
// ════════════════════════════════════════════════════════════

export interface AutopilotTask {
  id: string;
  title: string;
  detail: string;
  at: string;
  status: 'done' | 'running' | 'queued';
  disclosure: string;
}

// ════════════════════════════════════════════════════════════
// API & SIP gateway registry (cockpit Tab 5)
// ════════════════════════════════════════════════════════════

export interface GatewayService {
  id: string;
  name: string;
  category: 'Database' | 'Telephony' | 'Voice AI' | 'LLM' | 'Travel' | 'Insurance' | 'Payments' | 'Messaging';
  envVars: string[];
  status: 'stubbed' | 'schema_ready';
}

// ════════════════════════════════════════════════════════════
// Revenue snapshot (Super Admin dashboard projection)
// ════════════════════════════════════════════════════════════

export type RevenuePeriod = 'today' | 'week' | 'month';

export interface RevenueSnapshot {
  period: RevenuePeriod;
  grossRevenueUsd: number;
  operatingCostsUsd: number;
  staffSalaryUsd: number;
  aiVendorCostUsd: number;
  b2bFulfillmentCostUsd: number;
  netProfitUsd: number;
  /** 0..1, derived as netProfitUsd / grossRevenueUsd. */
  margin: number;
}

// ════════════════════════════════════════════════════════════
// Agency operational engines (Modules A–C)
// ════════════════════════════════════════════════════════════

// ── Module A: Document vault + AI screening + refusal rescue ──

export type VaultDocKind = 'passport' | 'photo' | 'bank_statement' | 'nid' | 'refusal_letter';

export interface ScreeningFlag {
  id: string;
  severity: 'blocker' | 'warning' | 'info';
  code: string;
  /** Actionable applicant-facing message, e.g. "Re-upload Required: …". */
  message: string;
}

export interface ScreeningResult {
  passed: boolean;
  flags: ScreeningFlag[];
  checkedAt: IsoTimestamp;
  /** Deterministic simulated OCR extraction (demo engine, clearly labeled). */
  extractedName: string | null;
}

export interface VaultDocument {
  id: string;
  kind: VaultDocKind;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedAt: IsoTimestamp;
  /** Data URL preview for images; null for PDFs. */
  previewDataUrl: string | null;
  screening: ScreeningResult;
}

export interface RefusalAnalysis {
  id: string;
  iso2: string;
  countryName: string;
  applicantName: string;
  clause: string;
  clauseLabel: string;
  diagnosis: string;
  rebuttalLetter: string;
  evidenceChecklist: string[];
  createdAt: IsoTimestamp;
}

export interface ApprovalFactor {
  label: string;
  impact: number;
  note: string;
}

export interface ApprovalScore {
  /** 0–99 exact pre-submission approval probability. */
  score: number;
  band: 'High Approval Chance' | 'Moderate' | 'Risk';
  factors: ApprovalFactor[];
  recommendations: string[];
}

// ── Module B: Autonomous e-Visa browser agent ──

export type EVisaBotStatus =
  | 'queued'
  | 'running'
  | 'awaiting_approval'
  | 'submitted'
  | 'polling'
  | 'delivered'
  | 'failed';

export interface EVisaBotStep {
  at: IsoTimestamp;
  label: string;
  detail: string;
}

export interface EVisaBotSession {
  id: string;
  iso2: string;
  countryName: string;
  applicantName: string;
  applicationId: string | null;
  status: EVisaBotStatus;
  steps: EVisaBotStep[];
  createdAt: IsoTimestamp;
  /** Live browser-viewport preview caption for the cockpit console. */
  viewportCaption: string;
}

// ── Module C: B2B ledger, file lifecycle, installments, radar, inbox ──

export interface B2BEmployer {
  id: string;
  name: string;
  country: string;
  sector: string;
  quotaTotal: number;
  quotaUsed: number;
  demandLetter: 'received' | 'pending' | 'expired';
  batches: number;
  commissionBalanceUsd: number;
  status: 'active' | 'paused';
}

export type FileStage =
  | 'docs_uploaded'
  | 'fraud_screened'
  | 'form_filled'
  | 'filed'
  | 'delivered';

export const FILE_STAGES: readonly FileStage[] = [
  'docs_uploaded',
  'fraud_screened',
  'form_filled',
  'filed',
  'delivered',
];

export interface OfficeFileCase {
  id: string;
  applicationId: string;
  clientName: string;
  clientPhone: string;
  stage: FileStage;
  assignedOfficerUserId: string;
  slaDueAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface InstallmentPlan {
  id: string;
  applicationId: string;
  clientName: string;
  totalUsd: number;
  /** 30% / 40% / 30% milestone schedule. */
  schedule: { pct: number; dueAt: IsoTimestamp; paidAt: IsoTimestamp | null }[];
  remindersSent: number;
}

export interface RenewalRadarItem {
  id: string;
  clientName: string;
  kind: 'passport' | 'visa';
  iso2: string;
  expiresAt: IsoTimestamp;
}

export interface InboxMessage {
  id: string;
  direction: 'in' | 'out';
  from: string;
  text: string;
  at: IsoTimestamp;
  /** Set when the message carries an uploaded document. */
  attachmentKind: VaultDocKind | null;
  syncedToVault: boolean;
}

export interface InboxThread {
  id: string;
  clientName: string;
  clientPhone: string;
  channel: 'whatsapp';
  messages: InboxMessage[];
  unread: number;
}

export interface AuditLogEntry {
  id: string;
  at: IsoTimestamp;
  actorLabel: string;
  action: string;
  detail: string;
}
