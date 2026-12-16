/**
 * apiGateway — THE single read/write boundary for shared ecosystem state.
 * ═══════════════════════════════════════════════════════════
 * All three portals (Client · Super Admin · AI Call & RBAC Cockpit)
 * subscribe to this store; every cross-portal side effect (order →
 * revenue → handoff ticket) is orchestrated here, never in UI code.
 *
 * DEMO (default): reactive in-memory state seeded from `fixtures.ts` —
 * works fully offline with zero configuration.
 * LIVE (opt-in): set `VITE_API_BASE_URL` and every command ALSO pushes to
 * the FastAPI orchestrator; `refreshFromServer()` + `connectRealtime()`
 * (Supabase Realtime) then keep this store reconciled across browsers.
 * Public method signatures never change — portals must not know whether
 * they are talking to fixtures or live APIs. See "Live API mode" below.
 */

import {
  FIXTURE_APPLICATIONS,
  FIXTURE_ATTENDANCE_SUMMARY,
  FIXTURE_CALL_LOGS,
  FIXTURE_CALL_TELEMETRY,
  FIXTURE_COUNTRIES,
  FIXTURE_HANDOFF_TICKETS,
  FIXTURE_OFFICE_CONSULTATIONS,
  FIXTURE_REVENUE_BASE,
  FIXTURE_STAFF_ATTENDANCE,
  FIXTURE_USERS,
  FIXTURE_VOICE_AGENTS,
  OFFICE_LOCATION,
} from '@/data/fixtures';
import { computeComboQuote, computeRevenueSnapshot, computeVisaQuote } from '@/services/feeMath';
import type {
  AiVoiceAgent,
  AppUser,
  Application,
  ApplicantProfile,
  Country,
  Department,
  FulfillmentAsset,
  FulfillmentAssetKind,
  HandoffTicket,
  Milestone,
  OfficeConsultation,
  Permission,
  PortalId,
  PreMeetingBrief,
  PriceBreakdown,
  QrEntryPass,
  RevenuePeriod,
  RevenueSnapshot,
  StaffAttendanceRecord,
  StaffRole,
  Theme,
  VisaCategory,
  VoiceCallLog,
} from '@/types/ecosystem';

// ────────────────────────────────────────────────────────────
// Live API mode (FastAPI orchestrator + Supabase Realtime)
// ────────────────────────────────────────────────────────────
// VITE_API_BASE_URL unset (default) → pure demo/offline store below.
// VITE_API_BASE_URL set → every command also writes to the FastAPI
// backend, and startup hydration + Supabase Realtime keep all browsers
// in sync. Server-only secrets never appear here — see .env.example.

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const API_BASE_URL = (ENV.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const SUPABASE_URL = (ENV.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = ENV.VITE_SUPABASE_ANON_KEY ?? '';
const LIVE_API_TOKEN = ENV.VITE_API_TOKEN ?? '';

/** True when the frontend is wired to the live FastAPI backend. */
export const isLiveApiMode = API_BASE_URL.length > 0;

async function liveFetchJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!isLiveApiMode) return null;
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined),
    };
    if (LIVE_API_TOKEN) headers.Authorization = `Bearer ${LIVE_API_TOKEN}`;
    const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null; // backend unreachable — the local store keeps serving the UI
  }
}

/** Fire-and-forget write to the orchestrator (local update already applied). */
function livePush(path: string, init?: RequestInit): void {
  if (!isLiveApiMode) return;
  void liveFetchJson(path, init);
}

function toOrderPayload(input: VisaOrderInput): Record<string, unknown> {
  const combo = input as VisaOrderInput & Partial<ComboOrderInput>;
  return {
    clientUserId: input.clientUserId ?? 'cli-demo',
    clientName: input.clientName,
    applicant: input.applicant,
    targetIso2: input.targetIso2,
    category: input.category,
    zeroHassle: input.zeroHassle,
    travelers: input.travelers,
    itineraryDays: input.itineraryDays,
    translatedDocCount: input.translatedDocCount ?? 0,
    includeLegalization: input.includeLegalization ?? false,
    flightUsd: combo.flightUsd ?? 0,
    hotelNights: combo.hotelNights ?? 0,
  };
}

// ────────────────────────────────────────────────────────────
// RBAC policy
// ────────────────────────────────────────────────────────────

export const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  super_admin: [
    'view_financials',
    'manage_staff_access',
    'view_api_gateway',
    'edit_ai_skills',
    'sync_visa_laws',
    'resolve_handoff',
    'view_all_handoffs',
    'view_department_handoffs',
    'listen_live',
    'whisper_to_ai',
    'warm_transfer',
    'book_office_slot',
  ],
  senior_manager: [
    'view_financials',
    'edit_ai_skills',
    'sync_visa_laws',
    'resolve_handoff',
    'view_all_handoffs',
    'view_department_handoffs',
    'listen_live',
    'whisper_to_ai',
    'warm_transfer',
    'book_office_slot',
  ],
  work_permit_b2b: [
    'resolve_handoff',
    'view_department_handoffs',
    'listen_live',
    'book_office_slot',
  ],
  visa_consultant: [
    'resolve_handoff',
    'view_department_handoffs',
    'listen_live',
    'book_office_slot',
  ],
};

export class PermissionError extends Error {
  readonly action: Permission;
  readonly role: StaffRole;

  constructor(action: Permission, role: StaffRole) {
    super(`RBAC denied: role "${role}" lacks permission "${action}"`);
    this.name = 'PermissionError';
    this.action = action;
    this.role = role;
  }
}

// ────────────────────────────────────────────────────────────
// State shape
// ────────────────────────────────────────────────────────────

export interface SessionState {
  activePortal: PortalId;
  activeRole: StaffRole;
  activeUserId: string;
  activeTabByPortal: Record<PortalId, string>;
  /** Glass theme for Admin + Cockpit portals (Client stays daylight). */
  theme: Theme;
}

export interface EcosystemState {
  session: SessionState;
  users: readonly AppUser[];
  staffAttendance: readonly StaffAttendanceRecord[];
  countries: readonly Country[];
  applications: readonly Application[];
  fulfillmentAssets: readonly FulfillmentAsset[];
  voiceAgents: readonly AiVoiceAgent[];
  callLogs: readonly VoiceCallLog[];
  handoffTickets: readonly HandoffTicket[];
  officeConsultations: readonly OfficeConsultation[];
  /** Orders placed this session (Portal 1 → Portal 2 revenue sync). */
  newOrderRevenueUsd: number;
  orderSequence: number;
  /** Per-user RBAC overrides granted/revoked by super_admin (live matrix). */
  permissionOverrides: Record<string, Partial<Record<Permission, boolean>>>;
  /** Last "Sync Country Visa Laws & Fees" run from the Skill Studio. */
  visaLawsSyncedAt: string | null;
}

// ────────────────────────────────────────────────────────────
// Command inputs
// ────────────────────────────────────────────────────────────

export interface VisaOrderInput {
  clientUserId?: string;
  clientName: string;
  applicant: ApplicantProfile;
  targetIso2: string;
  category: VisaCategory;
  zeroHassle: boolean;
  travelers?: number;
  itineraryDays?: number;
  translatedDocCount?: number;
  includeLegalization?: boolean;
}

export interface ComboOrderInput extends VisaOrderInput {
  /** Flight sector price per traveler (from travel API later). */
  flightUsd: number;
  hotelNights: number;
}

export interface ConsultationInput {
  clientUserId?: string;
  clientName: string;
  consultantUserId: string;
  slotStart: string;
  slotEnd: string;
  purpose: string;
  brief: PreMeetingBrief;
}

// ────────────────────────────────────────────────────────────
// Gateway
// ────────────────────────────────────────────────────────────

const MILESTONE_TEMPLATE: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'docs_verified', label: 'Docs Verified' },
  { key: 'travel_docs_issued', label: 'Travel Docs Issued' },
  { key: 'embassy_scheduled', label: 'Embassy/VFS Scheduled' },
  { key: 'visa_approved', label: 'Visa Approved' },
];

function freshMilestones(): Milestone[] {
  return MILESTONE_TEMPLATE.map((m) => ({ ...m, completedAt: null }));
}

const ZERO_HASSLE_ASSET_KINDS: readonly FulfillmentAssetKind[] = [
  'flight_reservation',
  'hotel_voucher',
  'medical_insurance',
  'travel_itinerary',
  'cover_letter',
];

const ASSET_TITLES: Record<FulfillmentAssetKind, string> = {
  flight_reservation: 'Confirmed Flight Reservation',
  hotel_voucher: 'Hotel & Accommodation Plan',
  medical_insurance: 'Embassy-Approved Travel Medical Insurance (€30k)',
  travel_itinerary: 'Day-by-Day Travel Itinerary',
  cover_letter: 'Embassy Cover Letter',
  certified_translation: 'Certified Translation',
  legalization: 'Legalization & Attestation',
};

export class ApiGateway {
  private state: EcosystemState;
  private listeners = new Set<() => void>();
  /** Server-authoritative revenue snapshots (live mode only). */
  private liveRevenue: Partial<Record<RevenuePeriod, RevenueSnapshot>> = {};

  constructor(initial?: Partial<EcosystemState>) {
    this.state = {
      session: {
        activePortal: 'client',
        activeRole: 'super_admin',
        activeUserId: 'usr-001',
        activeTabByPortal: {
          client: 'visas',
          admin: 'dashboard',
          cockpit: 'calls',
        },
        theme: 'light',
      },
      users: [...FIXTURE_USERS],
      staffAttendance: [...FIXTURE_STAFF_ATTENDANCE],
      countries: [...FIXTURE_COUNTRIES],
      applications: [...FIXTURE_APPLICATIONS],
      fulfillmentAssets: [],
      voiceAgents: [...FIXTURE_VOICE_AGENTS],
      callLogs: [...FIXTURE_CALL_LOGS],
      handoffTickets: [...FIXTURE_HANDOFF_TICKETS],
      officeConsultations: [...FIXTURE_OFFICE_CONSULTATIONS],
      newOrderRevenueUsd: 0,
      // Seeded in-flight trips occupy BSS-90421..BSS-90422 — new orders continue after them.
      orderSequence: FIXTURE_APPLICATIONS.length,
      permissionOverrides: {},
      visaLawsSyncedAt: null,
      ...initial,
    };
  }

  // ── store contract (useSyncExternalStore compatible) ──────

  getState = (): EcosystemState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private commit(next: EcosystemState): void {
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  private update(patch: Partial<EcosystemState>): void {
    this.commit({ ...this.state, ...patch });
  }

  // ── derived read models (fixtures & live wiring share these) ──

  private get activeUser(): AppUser {
    const user = this.state.users.find((u) => u.id === this.state.session.activeUserId);
    if (!user) throw new Error(`Unknown active user: ${this.state.session.activeUserId}`);
    return user;
  }

  getActiveUser = (): AppUser => this.activeUser;

  /** Effective permissions of any user (role + live grant/revoke overrides). */
  getUserPermissions(userId: string): Permission[] {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) throw new Error(`Unknown user: ${userId}`);
    const effective = new Set<Permission>(ROLE_PERMISSIONS[user.role]);
    const overrides = this.state.permissionOverrides[userId];
    if (overrides) {
      for (const [action, granted] of Object.entries(overrides)) {
        if (granted === true) effective.add(action as Permission);
        else if (granted === false) effective.delete(action as Permission);
      }
    }
    return [...effective];
  }

  can(action: Permission): boolean {
    return this.getUserPermissions(this.state.session.activeUserId).includes(action);
  }

  assertCan(action: Permission): void {
    if (!this.can(action)) throw new PermissionError(action, this.state.session.activeRole);
  }

  /** Department-scoped handoff queue (Portal 3 tab 3 + SQL RLS mirror). */
  getVisibleHandoffTickets(): HandoffTicket[] {
    const { activeRole, activeUserId } = this.state.session;
    if (activeRole === 'super_admin' || activeRole === 'senior_manager') {
      return [...this.state.handoffTickets];
    }
    const dept = this.activeUser.department;
    return this.state.handoffTickets.filter(
      (t) => t.department === dept || t.assignedUserId === activeUserId,
    );
  }

  getRevenueSnapshot(period: RevenuePeriod = 'today'): RevenueSnapshot {
    this.assertCan('view_financials');
    const live = this.liveRevenue[period];
    if (live) return live;
    const base = FIXTURE_REVENUE_BASE[period];
    // New orders count toward today AND the enclosing week/month windows.
    return computeRevenueSnapshot({ period, ...base, newOrderRevenueUsd: this.state.newOrderRevenueUsd });
  }

  getAttendanceSummary(): { present: number; total: number } {
    return { ...FIXTURE_ATTENDANCE_SUMMARY };
  }

  getCallTelemetry(): { activeCalls: number; capacity: number; avgLatencyMs: number } {
    return { ...FIXTURE_CALL_TELEMETRY };
  }

  getCountry(iso2: string): Country {
    const country = this.state.countries.find((c) => c.iso2 === iso2);
    if (!country) throw new Error(`Unknown destination country: ${iso2}`);
    return country;
  }

  // ── session ──────────────────────────────────────────────

  switchPortal(activePortal: PortalId): void {
    this.update({ session: { ...this.state.session, activePortal } });
  }

  switchRole(activeRole: StaffRole): void {
    const user = this.state.users.find((u) => u.role === activeRole);
    if (!user) throw new Error(`No fixture user for role: ${activeRole}`);
    this.update({
      session: { ...this.state.session, activeRole, activeUserId: user.id },
    });
  }

  setActiveTab(portal: PortalId, tab: string): void {
    this.update({
      session: {
        ...this.state.session,
        activeTabByPortal: { ...this.state.session.activeTabByPortal, [portal]: tab },
      },
    });
  }

  /** Light/Dark reflective glass toggle (Admin + Cockpit portals). */
  setTheme(theme: Theme): void {
    this.update({ session: { ...this.state.session, theme } });
  }

  // ── Executive: role access matrix (grant/revoke live) ─────

  setUserPermission(userId: string, action: Permission, granted: boolean): void {
    this.assertCan('manage_staff_access');
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) throw new Error(`Unknown user: ${userId}`);
    const existing = this.state.permissionOverrides[userId] ?? {};
    this.update({
      permissionOverrides: {
        ...this.state.permissionOverrides,
        [userId]: { ...existing, [action]: granted },
      },
    });
    livePush(`/admin/users/${userId}/permissions`, {
      method: 'POST',
      body: JSON.stringify({ permission: action, granted }),
    });
  }

  // ── Skill Studio (role-gated AI training) ─────────────────

  updateVoiceAgent(
    agentId: string,
    patch: Partial<Pick<AiVoiceAgent, 'enabledSkills' | 'languages' | 'tone' | 'specialty' | 'status'>>,
  ): AiVoiceAgent {
    this.assertCan('edit_ai_skills');
    const agent = this.state.voiceAgents.find((a) => a.id === agentId);
    if (!agent) throw new Error(`Unknown voice agent: ${agentId}`);
    const updated: AiVoiceAgent = { ...agent, ...patch };
    this.update({
      voiceAgents: this.state.voiceAgents.map((a) => (a.id === agentId ? updated : a)),
    });
    livePush(`/voice-swarm/agents/${agentId}`, { method: 'PATCH', body: JSON.stringify(patch) });
    return updated;
  }

  /** "Sync updated Country Visa Laws & Fees" — manager tier. */
  syncVisaLaws(): string {
    this.assertCan('sync_visa_laws');
    const syncedAt = new Date().toISOString();
    this.update({ visaLawsSyncedAt: syncedAt });
    for (const agent of this.state.voiceAgents) {
      livePush(`/voice-swarm/agents/${agent.id}/sync-visa-laws`, { method: 'POST' });
    }
    return syncedAt;
  }

  // ── Live call actions (RBAC-gated) ────────────────────────

  /** "Whisper to AI" — staff guidance injected into the live transcript. */
  whisperToCall(callId: string, text: string): VoiceCallLog {
    this.assertCan('whisper_to_ai');
    const call = this.state.callLogs.find((c) => c.id === callId);
    if (!call) throw new Error(`Unknown call: ${callId}`);
    const updated: VoiceCallLog = {
      ...call,
      transcript: [...call.transcript, { speaker: 'staff', text, atMs: call.durationSeconds * 1000 }],
    };
    this.update({ callLogs: this.state.callLogs.map((c) => (c.id === callId ? updated : c)) });
    livePush(`/voice-swarm/calls/${callId}/whisper`, { method: 'POST', body: JSON.stringify({ text }) });
    return updated;
  }

  /** "Warm Transfer to Me" — the staff member takes over the call. */
  warmTransferCall(callId: string): VoiceCallLog {
    this.assertCan('warm_transfer');
    const call = this.state.callLogs.find((c) => c.id === callId);
    if (!call) throw new Error(`Unknown call: ${callId}`);
    const updated: VoiceCallLog = { ...call, status: 'transferring' };
    this.update({ callLogs: this.state.callLogs.map((c) => (c.id === callId ? updated : c)) });
    livePush(`/voice-swarm/calls/${callId}/warm-transfer`, { method: 'POST' });
    return updated;
  }

  // ── Office desk ───────────────────────────────────────────

  /** QR check-in simulator — verifies the minted pass code. */
  checkInConsultation(consultationId: string, passCode: string): OfficeConsultation {
    const consultation = this.state.officeConsultations.find((c) => c.id === consultationId);
    if (!consultation) throw new Error(`Unknown consultation: ${consultationId}`);
    if (consultation.checkedInAt) throw new Error('Client already checked in');
    const provided = passCode.trim().toUpperCase();
    const expected = consultation.qrPass.passCode.trim().toUpperCase();
    if (provided !== expected) throw new Error('Invalid QR pass code');
    const updated: OfficeConsultation = { ...consultation, checkedInAt: new Date().toISOString() };
    this.update({
      officeConsultations: this.state.officeConsultations.map((c) =>
        c.id === consultationId ? updated : c,
      ),
    });
    livePush('/applications/consultations/check-in', {
      method: 'POST',
      body: JSON.stringify({ passCode: provided }),
    });
    return updated;
  }

  // ── Portal 1 commands (cross-portal side effects live here) ──

  private makeQrPass(consultantName: string, sequence: number): QrEntryPass {
    const code = `BSS-QR${String(1000 + (sequence % 9000))}K`;
    return {
      passCode: code,
      consultantName,
      deskNumber: `D-${String((sequence % 20) + 1).padStart(2, '0')}`,
      officeLocation: OFFICE_LOCATION,
      issuedAt: new Date().toISOString(),
    };
  }

  private addHandoffTicket(partial: Pick<HandoffTicket, 'department' | 'summary'> & Partial<HandoffTicket>): HandoffTicket {
    const now = new Date().toISOString();
    const ticket: HandoffTicket = {
      id: `tkt-${String(this.state.handoffTickets.length + 1).padStart(3, '0')}-${this.state.orderSequence}`,
      callLogId: null,
      applicationId: null,
      assignedUserId: null,
      notes: [],
      status: 'open',
      escalated: false,
      createdAt: now,
      updatedAt: now,
      ...partial,
    };
    return ticket;
  }

  private applyOrder(input: VisaOrderInput, kind: 'visa' | 'combo', breakdown: PriceBreakdown): Application {
    const country = this.getCountry(input.targetIso2);
    const now = new Date().toISOString();
    const orderSequence = this.state.orderSequence + 1;
    const application: Application = {
      id: `BSS-${90420 + orderSequence}`,
      kind,
      clientUserId: input.clientUserId ?? 'cli-demo',
      clientName: input.clientName,
      targetIso2: country.iso2,
      targetCountryName: country.name,
      category: input.category,
      status: 'docs_pending',
      applicant: input.applicant,
      breakdown,
      milestones: freshMilestones(),
      createdAt: now,
      updatedAt: now,
    };

    // Zero-Hassle auto-fulfillment assets.
    const assets: FulfillmentAsset[] = [];
    if (input.zeroHassle) {
      const kinds: FulfillmentAssetKind[] = [...ZERO_HASSLE_ASSET_KINDS];
      if ((input.translatedDocCount ?? 0) > 0) kinds.push('certified_translation');
      if (input.includeLegalization) kinds.push('legalization');
      kinds.forEach((assetKind, i) => {
        assets.push({
          id: `ast-${application.id}-${i + 1}`,
          applicationId: application.id,
          kind: assetKind,
          title: ASSET_TITLES[assetKind],
          voucherRef: `V-${application.id}-${String(i + 1).padStart(2, '0')}`,
          previewUrl: `#preview/${application.id}/${assetKind}`,
          issuedAt: now,
        });
      });
    }

    // Portal 3 follow-up: route by visa category.
    const department: Department = input.category === 'work_employment' ? 'work_permit_b2b' : 'visa_ops';
    const ticket = this.addHandoffTicket({
      department,
      applicationId: application.id,
      summary: `New paid ${kind} order ${application.id} — ${country.name} (${input.category}) for ${input.clientName}`,
    });

    this.commit({
      ...this.state,
      applications: [...this.state.applications, application],
      fulfillmentAssets: [...this.state.fulfillmentAssets, ...assets],
      handoffTickets: [...this.state.handoffTickets, ticket],
      newOrderRevenueUsd: this.state.newOrderRevenueUsd + breakdown.totalUsd,
      orderSequence,
    });
    // Live mode: the orchestrator persists the order, runs Zero-Hassle
    // Auto-Fulfillment in the background and owns profit accounting.
    livePush('/applications/orders', {
      method: 'POST',
      body: JSON.stringify({ kind, ...toOrderPayload(input) }),
    });
    return application;
  }

  /**
   * Portal 1 → Portal 2 + Portal 3 live sync:
   * a paid visa order instantly bumps admin revenue and opens a
   * department-scoped follow-up ticket in the staff cockpit.
   */
  submitVisaOrder(input: VisaOrderInput): Application {
    const rule = this.getCountry(input.targetIso2).visaRules.find((r) => r.category === input.category);
    if (!rule) {
      throw new Error(`No visa rule for ${input.targetIso2} / ${input.category}`);
    }
    const breakdown = computeVisaQuote({
      visaFeeUsd: rule.feeUsd,
      travelers: input.travelers,
      zeroHassle: input.zeroHassle,
      itineraryDays: input.itineraryDays,
      translatedDocCount: input.translatedDocCount,
      includeLegalization: input.includeLegalization,
    });
    return this.applyOrder(input, 'visa', breakdown);
  }

  /** Visa + Travel Combo order — same sync guarantees as submitVisaOrder. */
  submitComboOrder(input: ComboOrderInput): Application {
    const rule = this.getCountry(input.targetIso2).visaRules.find((r) => r.category === input.category);
    if (!rule) {
      throw new Error(`No visa rule for ${input.targetIso2} / ${input.category}`);
    }
    const breakdown = computeComboQuote({
      visaFeeUsd: rule.feeUsd,
      flightUsd: input.flightUsd,
      hotelNights: input.hotelNights,
      travelers: input.travelers,
      itineraryDays: input.itineraryDays,
      translatedDocCount: input.translatedDocCount,
    });
    return this.applyOrder(input, 'combo', breakdown);
  }

  /**
   * Portal 1 → Portal 3 sync: booking a physical-office slot issues a
   * VIP QR entry pass AND creates the appointment + prep follow-up.
   */
  bookOfficeConsultation(input: ConsultationInput): OfficeConsultation {
    this.assertCan('book_office_slot');
    const consultant = this.state.users.find((u) => u.id === input.consultantUserId);
    if (!consultant) throw new Error(`Unknown consultant: ${input.consultantUserId}`);
    const now = new Date().toISOString();
    const orderSequence = this.state.orderSequence + 1;
    const consultation: OfficeConsultation = {
      id: `off-${String(this.state.officeConsultations.length + 1).padStart(3, '0')}-${orderSequence}`,
      clientUserId: input.clientUserId ?? 'cli-demo',
      clientName: input.clientName,
      consultantUserId: consultant.id,
      consultantName: consultant.fullName,
      slotStart: input.slotStart,
      slotEnd: input.slotEnd,
      purpose: input.purpose,
      qrPass: this.makeQrPass(consultant.fullName, orderSequence),
      preMeetingBrief: input.brief,
      checkedInAt: null,
      createdAt: now,
    };
    const followUp = this.addHandoffTicket({
      department: consultant.department,
      assignedUserId: consultant.id,
      summary: `Prepare 30-second pre-meeting brief for ${input.clientName} — ${input.purpose}`,
    });
    this.commit({
      ...this.state,
      officeConsultations: [...this.state.officeConsultations, consultation],
      handoffTickets: [...this.state.handoffTickets, followUp],
      orderSequence,
    });
    livePush('/applications/consultations', {
      method: 'POST',
      body: JSON.stringify({
        clientUserId: consultation.clientUserId,
        clientName: consultation.clientName,
        consultantUserId: consultation.consultantUserId,
        slotStart: consultation.slotStart,
        slotEnd: consultation.slotEnd,
        purpose: consultation.purpose,
        brief: consultation.preMeetingBrief,
      }),
    });
    return consultation;
  }

  // ── Portal 3 commands ────────────────────────────────────

  /** "Resolve, Log Notes & Hand Back to AI" — visible tickets only. */
  resolveHandoffTicket(ticketId: string, note: string): HandoffTicket {
    this.assertCan('resolve_handoff');
    const ticket = this.state.handoffTickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error(`Unknown handoff ticket: ${ticketId}`);
    const visible = this.getVisibleHandoffTickets().some((t) => t.id === ticketId);
    if (!visible) {
      throw new Error(`Handoff ticket ${ticketId} is outside your department scope`);
    }
    const now = new Date().toISOString();
    const resolved: HandoffTicket = {
      ...ticket,
      status: 'handed_back',
      notes: [...ticket.notes, note],
      updatedAt: now,
    };
    this.update({
      handoffTickets: this.state.handoffTickets.map((t) => (t.id === ticketId ? resolved : t)),
    });
    livePush(`/handoffs/${ticketId}/resolve`, { method: 'POST', body: JSON.stringify({ note }) });
    return resolved;
  }

  // ── Live API mode: server reconciliation ─────────────────

  /**
   * Pull server-authoritative collections into the local projection.
   * No-op in demo mode. Runs automatically at startup when live.
   */
  async refreshFromServer(): Promise<void> {
    if (!isLiveApiMode) return;
    const [applications, tickets, agents, calls, consultations, revToday, revWeek, revMonth] =
      await Promise.all([
        liveFetchJson<Application[]>('/applications/orders'),
        liveFetchJson<HandoffTicket[]>('/handoffs'),
        liveFetchJson<AiVoiceAgent[]>('/voice-swarm/agents'),
        liveFetchJson<VoiceCallLog[]>('/voice-swarm/calls'),
        liveFetchJson<OfficeConsultation[]>('/applications/consultations'),
        liveFetchJson<RevenueSnapshot>('/admin/finance/revenue?period=today'),
        liveFetchJson<RevenueSnapshot>('/admin/finance/revenue?period=week'),
        liveFetchJson<RevenueSnapshot>('/admin/finance/revenue?period=month'),
      ]);
    const patch: Partial<EcosystemState> = {};
    if (applications) patch.applications = applications;
    if (tickets) patch.handoffTickets = tickets.map((t) => normalizeTicketStatus(t));
    if (agents) patch.voiceAgents = agents;
    if (calls) patch.callLogs = calls;
    if (consultations) patch.officeConsultations = consultations;
    if (Object.keys(patch).length > 0) this.update(patch);
    const liveRevenue: Partial<Record<RevenuePeriod, RevenueSnapshot>> = {};
    if (revToday) liveRevenue.today = revToday;
    if (revWeek) liveRevenue.week = revWeek;
    if (revMonth) liveRevenue.month = revMonth;
    this.liveRevenue = liveRevenue;
  }

  /** Merge a Supabase Realtime event (another browser's write) into local state. */
  applyRealtimeEvent(eventType: string, payload: Record<string, unknown>): void {
    const upsert = <T extends { id: string }>(list: readonly T[], item: T): T[] =>
      list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
    switch (eventType) {
      case 'application_created':
      case 'application_updated':
      case 'payment_confirmed': {
        const app = payload.application as Application | undefined;
        if (app) this.update({ applications: upsert(this.state.applications, app) });
        break;
      }
      case 'fulfillment_completed': {
        const assets = (payload.assets as FulfillmentAsset[] | undefined) ?? [];
        const known = new Set(this.state.fulfillmentAssets.map((a) => a.id));
        const fresh = assets.filter((a) => !known.has(a.id));
        if (fresh.length > 0) {
          this.update({ fulfillmentAssets: [...this.state.fulfillmentAssets, ...fresh] });
        }
        break;
      }
      case 'handoff_created': {
        const ticket = payload.ticket as HandoffTicket | undefined;
        if (ticket) this.update({ handoffTickets: upsert(this.state.handoffTickets, ticket) });
        break;
      }
      case 'handoff_resolved': {
        const ticket = payload.ticket as HandoffTicket | undefined;
        if (ticket) {
          this.update({ handoffTickets: upsert(this.state.handoffTickets, normalizeTicketStatus(ticket)) });
        }
        break;
      }
      case 'call_updated': {
        const call = payload.call as VoiceCallLog | undefined;
        if (call) this.update({ callLogs: upsert(this.state.callLogs, call) });
        break;
      }
      case 'voice_agent_updated': {
        const agent = payload.agent as AiVoiceAgent | undefined;
        if (agent) this.update({ voiceAgents: upsert(this.state.voiceAgents, agent) });
        break;
      }
      default:
        break;
    }
  }

  /**
   * Subscribe this store to Supabase Realtime (`realtime_events` inserts)
   * so every browser shares one live ecosystem. Returns an unsubscribe
   * function. No-op unless live mode + Supabase are configured.
   */
  connectRealtime(): () => void {
    if (!isLiveApiMode || !SUPABASE_URL || !SUPABASE_ANON_KEY || typeof WebSocket === 'undefined') {
      return () => undefined;
    }
    const ws = new WebSocket(
      `${SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}&vsn=1.0.0`,
    );
    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          topic: 'realtime:realtime_events',
          event: 'phx_join',
          ref: '1',
          payload: {
            config: {
              postgres_changes: [{ event: 'INSERT', schema: 'public', table: 'realtime_events' }],
            },
          },
        }),
      );
    };
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          event?: string;
          payload?: {
            record?: { event_type?: string; eventType?: string; payload?: Record<string, unknown> };
          };
        };
        const record = msg.payload?.record;
        if (msg.event === 'postgres_changes' && record) {
          this.applyRealtimeEvent(record.event_type ?? record.eventType ?? '', record.payload ?? {});
        }
      } catch {
        /* malformed frame — ignore */
      }
    };
    return () => ws.close();
  }
}

/** Server status 'resolved' maps onto the frontend 'handed_back' vocabulary. */
function normalizeTicketStatus(ticket: HandoffTicket): HandoffTicket {
  const raw = (ticket as unknown as { status: string }).status;
  return raw === 'resolved'
    ? { ...ticket, status: 'handed_back' as HandoffTicket['status'] }
    : ticket;
}

// ────────────────────────────────────────────────────────────
// Instances
// ────────────────────────────────────────────────────────────

/** Fresh isolated ecosystem — used by tests and Storybook-style sandboxes. */
export function createEcosystem(initial?: Partial<EcosystemState>): ApiGateway {
  return new ApiGateway(initial);
}

/** App-wide singleton backing all three portals. */
export const apiGateway = createEcosystem();

// Live mode: hydrate from the orchestrator and keep every browser in sync.
// Demo/offline mode (no VITE_API_BASE_URL) never touches the network.
if (isLiveApiMode) {
  void apiGateway.refreshFromServer();
  apiGateway.connectRealtime();
}
