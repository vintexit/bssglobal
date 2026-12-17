"""Pydantic schemas — serialized camelCase to match the frontend domain types 1:1."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


def to_camel(name: str) -> str:
    head, *rest = name.split("_")
    return head + "".join(part.title() for part in rest)


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# ── Shared value objects ──────────────────────────────────────


class ApplicantProfile(ApiModel):
    full_name: str
    passport_number: str
    nationality_iso2: str
    date_of_birth: str
    passport_expiry: str


class PriceLine(ApiModel):
    label: str
    amount_usd: float


class PriceBreakdown(ApiModel):
    lines: list[PriceLine]
    subtotal_usd: float
    discount_usd: float
    total_usd: float
    currency: Literal["USD"] = "USD"


class Milestone(ApiModel):
    key: str
    label: str
    completed_at: str | None = None


class VisaRule(ApiModel):
    category: str
    processing_hours: int
    validity_days: int
    max_stay_days: int
    fee_usd: float
    approval_rate: float
    badges: list[str] = Field(default_factory=list)
    required_docs: list[str] = Field(default_factory=list)


class Country(ApiModel):
    id: str
    iso2: str
    name: str
    flag_emoji: str
    region: str
    visa_rules: list[VisaRule]


# ── Applications ──────────────────────────────────────────────


class OrderCreate(ApiModel):
    kind: Literal["visa", "combo"] = "visa"
    client_user_id: str = "cli-demo"
    client_name: str
    applicant: ApplicantProfile
    target_iso2: str
    category: str
    zero_hassle: bool = True
    travelers: int = 1
    itinerary_days: int = 5
    translated_doc_count: int = 0
    include_legalization: bool = False
    # combo-only fields
    flight_usd: float = 0.0
    hotel_nights: int = 0


class FulfillmentAsset(ApiModel):
    id: str
    application_id: str
    kind: str
    title: str
    voucher_ref: str
    preview_url: str
    issued_at: str


class Application(ApiModel):
    id: str
    kind: str
    client_user_id: str
    client_name: str
    target_iso2: str
    target_country_name: str
    category: str | None
    status: str = "docs_pending"
    payment_status: str = "pending"
    applicant: ApplicantProfile
    breakdown: PriceBreakdown
    milestones: list[Milestone]
    created_at: str
    updated_at: str


# ── Office consultations (QR passes) ─────────────────────────


class PreMeetingBrief(ApiModel):
    budget_usd: float = 0.0
    target_iso2: str = ""
    verified_docs: list[str] = Field(default_factory=list)
    phone_summary: str = ""


class QrEntryPass(ApiModel):
    pass_code: str
    consultant_name: str
    desk_number: str
    office_location: str
    issued_at: str


class ConsultationCreate(ApiModel):
    client_user_id: str = "cli-demo"
    client_name: str
    consultant_user_id: str
    slot_start: str
    slot_end: str
    purpose: str
    brief: PreMeetingBrief = Field(default_factory=PreMeetingBrief)


class OfficeConsultation(ApiModel):
    id: str
    client_user_id: str
    client_name: str
    consultant_user_id: str
    consultant_name: str
    slot_start: str
    slot_end: str
    purpose: str
    qr_pass: QrEntryPass
    pre_meeting_brief: PreMeetingBrief
    checked_in_at: str | None = None
    created_at: str


class CheckInRequest(ApiModel):
    pass_code: str


# ── Handoffs ──────────────────────────────────────────────────


class HandoffCreate(ApiModel):
    summary: str
    department: str
    call_log_id: str | None = None
    application_id: str | None = None
    assigned_user_id: str | None = None
    escalated: bool = False


class HandoffResolveRequest(ApiModel):
    note: str = "Resolved by staff — handed back to AI."


class HandoffTicket(ApiModel):
    id: str
    call_log_id: str | None = None
    application_id: str | None = None
    department: str
    assigned_user_id: str | None = None
    summary: str
    notes: list[str] = Field(default_factory=list)
    status: str = "open"
    escalated: bool = False
    created_at: str
    updated_at: str


# ── Voice swarm ───────────────────────────────────────────────


class VoiceAgentUpdate(ApiModel):
    specialty: str | None = None
    languages: list[str] | None = None
    tone: str | None = None
    enabled_skills: list[str] | None = None
    status: str | None = None


class VoiceAgent(ApiModel):
    id: str
    codename: str
    specialty: str
    languages: list[str]
    tone: str
    enabled_skills: list[str]
    status: str


class WhisperRequest(ApiModel):
    text: str


class CallActionResponse(ApiModel):
    call_id: str
    status: str
    detail: str
    transcript_tail: list[dict[str, Any]] = Field(default_factory=list)


class SipEvent(ApiModel):
    event: str
    call_id: str
    caller_name: str = "Unknown caller"
    caller_phone: str = ""
    topic: str = "General enquiry"
    status: str = "active"
    duration_seconds: int = 0
    latency_ms: int = 0
    transcript: list[dict[str, Any]] = Field(default_factory=list)


# ── Admin ─────────────────────────────────────────────────────


class RevenueSnapshot(ApiModel):
    period: str
    gross_revenue_usd: float
    operating_costs_usd: float
    staff_salary_usd: float
    ai_vendor_cost_usd: float
    b2b_fulfillment_cost_usd: float
    net_profit_usd: float
    margin: float


class MasterBrainRequest(ApiModel):
    question: str


class MasterBrainResponse(ApiModel):
    question: str
    spoken: str
    metrics: list[dict[str, str]] = Field(default_factory=list)


class AutopilotState(ApiModel):
    enabled: bool = False
    killed: bool = False
    tasks: list[dict[str, Any]] = Field(default_factory=list)


class AutopilotToggle(ApiModel):
    enabled: bool


class PermissionOverrideRequest(ApiModel):
    permission: str
    granted: bool


class UserPermissionsResponse(ApiModel):
    user_id: str
    role: str
    permissions: list[str]
    overrides: dict[str, bool]


# ── Webhooks ──────────────────────────────────────────────────


class PaymentWebhookEvent(ApiModel):
    provider: str = "sslcommerz"
    tran_id: str
    status: str
    amount_usd: float = 0.0
    val_id: str = ""
    signature: str = ""


class WhatsAppNotifyRequest(ApiModel):
    to: str
    message: str
    template: str | None = None


class HealthResponse(ApiModel):
    status: str = "ok"
    app: str
    environment: str
    store: str
    # Number of call-history rows the store can serve; proves history survives
    # a redeploy instead of living only in memory.
    calls_stored: int = 0
    integrations: dict[str, str]


# ── Agency operational engines (Modules A–C) ──────────────────


class FileMetaIn(ApiModel):
    file_name: str
    file_size: int
    file_type: str = ""


class ScreeningContextIn(ApiModel):
    applicant_name: str = ""
    passport_expiry: str = ""
    date_of_birth: str = ""


class VaultUploadRequest(ApiModel):
    kind: str
    meta: FileMetaIn
    ctx: ScreeningContextIn = ScreeningContextIn()


class RefusalRequest(ApiModel):
    iso2: str
    applicant_name: str = ""


class ApprovalScoreRequest(ApiModel):
    passport_validity_months: float = 0
    travel_history_count: float = 0
    bank_balance_usd: float = 0
    employment_years: float = 0
    prior_refusals: float = 0
    open_flags: float = 0


class EmbassyPackRequest(ApiModel):
    applicant_name: str
    iso2: str
    category_label: str = "Tourist / Short Stay"
    passport_number: str = ""
    nationality_iso2: str = "BD"
    date_of_birth: str = ""
    passport_expiry: str = ""


class EVisaLaunchRequest(ApiModel):
    iso2: str
    applicant_name: str
    application_id: str | None = None


class BatchAssignRequest(ApiModel):
    candidates: int = 5


class DemandLetterRequest(ApiModel):
    status: str


class SettlementRequest(ApiModel):
    usd: float


class StageUpdateRequest(ApiModel):
    stage: str


class InstallmentPayRequest(ApiModel):
    index: int
