"""
Persistence layer.

Two interchangeable stores behind one interface:

* ``InMemoryStore`` — deterministic demo/test store seeded from
  ``seed_data`` (mirrors the frontend fixtures).
* ``SupabaseStore`` — reads/writes the Postgres schema from
  ``supabase/migrations/001_initial_schema_and_rls.sql`` via the
  service-role client. Volatile runtime state (autopilot flags,
  revenue counters, permission overrides, attendance) stays in memory
  until config tables exist for it.

`get_store()` picks the Supabase store automatically when
SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured.
"""

from __future__ import annotations

import copy
import logging
import threading
from datetime import datetime, timezone
from typing import Any

log = logging.getLogger(__name__)

from app.core.config import get_settings
from app.services import agency_seed, seed_data
from app.services.fee_math import compute_revenue_snapshot

Role = str  # canonical: super_admin | senior_manager | work_permit_officer | visa_consultant | client


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def to_camel(name: str) -> str:
    head, *rest = name.split("_")
    return head + "".join(part.title() for part in rest)


def camel_keys(obj: Any) -> Any:
    """Recursively convert dict keys to camelCase (seed → store shape)."""
    if isinstance(obj, dict):
        return {to_camel(k): camel_keys(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [camel_keys(v) for v in obj]
    return obj


def canonical_role(frontend_role: str) -> Role:
    """Map the frontend role vocabulary onto the backend canonical roles."""
    return "work_permit_officer" if frontend_role == "work_permit_b2b" else frontend_role


class InMemoryStore:
    """JSON-shaped dict collections keyed by id, guarded by an RLock."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.mode = "in-memory"
        self.countries: list[dict] = []
        self.users: list[dict] = []
        self.attendance: list[dict] = []
        self.applications: dict[str, dict] = {}
        self.fulfillments: dict[str, list[dict]] = {}
        self.consultations: dict[str, dict] = {}
        self.handoffs: dict[str, dict] = {}
        self.agents: dict[str, dict] = {}
        self.calls: dict[str, dict] = {}
        self.sip_events: list[dict] = []
        self.permission_overrides: dict[str, dict[str, bool]] = {}
        self.revenue_base: dict[str, dict] = {}
        self.new_order_revenue_usd: float = 0.0
        self.autopilot: dict = {"enabled": False, "killed": False, "tasks": []}
        self.payments: dict[str, dict] = {}
        self.whatsapp_log: list[dict] = []
        self.order_sequence = 0
        # Agency operational engines (Modules A–C): generic id-keyed collections.
        self.agency: dict[str, dict[str, dict]] = {}
        self.seed()

    # ── seeding ────────────────────────────────────────────────
    def seed(self) -> None:
        with self._lock:
            self.countries = []
            for iso2, name, flag, region, rules in seed_data.COUNTRY_SEED:
                self.countries.append(
                    {
                        "id": f"cty-{iso2.lower()}",
                        "iso2": iso2,
                        "name": name,
                        "flagEmoji": flag,
                        "region": region,
                        "visaRules": [
                            {
                                "category": cat,
                                "processingHours": hours,
                                "validityDays": validity,
                                "maxStayDays": stay,
                                "feeUsd": fee,
                                "approvalRate": approval,
                                "badges": seed_data.badges_for(cat, hours, approval),
                                "requiredDocs": seed_data.docs_for(cat),
                            }
                            for (cat, hours, validity, stay, fee, approval) in rules
                        ],
                    }
                )

            self.users = []
            for uid, full_name, email, role, dept, color in seed_data.USER_SEED:
                self.users.append(
                    {
                        "id": uid,
                        "fullName": full_name,
                        "email": email,
                        "role": canonical_role(role),
                        "department": dept,
                        "avatarColor": color,
                    }
                )

            self.attendance = []
            for i, (name, role, dept, status, check_in, with_client, files, conv) in enumerate(seed_data.ATTENDANCE_SEED):
                user = next((u for u in self.users if u["fullName"] == name), None)
                self.attendance.append(
                    {
                        "id": f"att-{i + 1:03d}",
                        "userId": user["id"] if user else f"usr-x{i + 1}",
                        "fullName": name,
                        "role": canonical_role(role),
                        "department": dept,
                        "status": status,
                        "checkInAt": check_in,
                        "checkOutAt": None,
                        "withClientNow": with_client,
                        "activeFileCount": files,
                        "conversionRate": conv,
                    }
                )

            # Two seeded applications mirroring FIXTURE_APPLICATIONS (IDs stay
            # stable so the next live order is BSS-90423, matching the frontend).
            self.applications = {
                "BSS-90421": {
                    "id": "BSS-90421",
                    "kind": "combo",
                    "clientUserId": "cli-001",
                    "clientName": "Rafiqul Alam",
                    "targetIso2": "GB",
                    "targetCountryName": "United Kingdom",
                    "category": "tourist",
                    "status": "embassy_scheduled",
                    "paymentStatus": "paid",
                    "applicant": {
                        "fullName": "Rafiqul Alam",
                        "passportNumber": "BD1234567",
                        "nationalityIso2": "BD",
                        "dateOfBirth": "1988-09-21",
                        "passportExpiry": "2029-06-30",
                    },
                    "breakdown": {
                        "lines": [
                            {"label": "Government visa fee", "amountUsd": 189},
                            {"label": "BSS concierge service fee", "amountUsd": 49},
                            {"label": "Zero-Hassle travel pack", "amountUsd": 137},
                            {"label": "Flight + hotel bundle", "amountUsd": 1240},
                        ],
                        "subtotalUsd": 1615,
                        "discountUsd": 129.2,
                        "totalUsd": 1485.8,
                        "currency": "USD",
                    },
                    "milestones": [
                        {"key": "docs_verified", "label": "Docs Verified", "completedAt": "2026-12-11T10:12:00+06:00"},
                        {"key": "travel_docs_issued", "label": "Travel Docs Issued", "completedAt": "2026-12-13T15:40:00+06:00"},
                        {"key": "embassy_scheduled", "label": "Embassy/VFS Scheduled", "completedAt": "2026-12-15T09:05:00+06:00"},
                        {"key": "visa_approved", "label": "Visa Approved", "completedAt": None},
                    ],
                    "createdAt": "2026-12-10T11:00:00+06:00",
                    "updatedAt": "2026-12-15T09:05:00+06:00",
                },
                "BSS-90422": {
                    "id": "BSS-90422",
                    "kind": "visa",
                    "clientUserId": "cli-002",
                    "clientName": "Kamal Hossain",
                    "targetIso2": "PL",
                    "targetCountryName": "Poland",
                    "category": "work_employment",
                    "status": "travel_docs_issued",
                    "paymentStatus": "paid",
                    "applicant": {
                        "fullName": "Kamal Hossain",
                        "passportNumber": "BW7654321",
                        "nationalityIso2": "BD",
                        "dateOfBirth": "1994-02-08",
                        "passportExpiry": "2031-11-12",
                    },
                    "breakdown": {
                        "lines": [
                            {"label": "Government visa fee", "amountUsd": 279},
                            {"label": "BSS concierge service fee", "amountUsd": 49},
                            {"label": "Certified translation (3 docs)", "amountUsd": 54},
                            {"label": "Legalization & attestation", "amountUsd": 65},
                        ],
                        "subtotalUsd": 447,
                        "discountUsd": 0,
                        "totalUsd": 447,
                        "currency": "USD",
                    },
                    "milestones": [
                        {"key": "docs_verified", "label": "Docs Verified", "completedAt": "2026-12-12T13:30:00+06:00"},
                        {"key": "travel_docs_issued", "label": "Travel Docs Issued", "completedAt": "2026-12-15T16:20:00+06:00"},
                        {"key": "embassy_scheduled", "label": "Embassy/VFS Scheduled", "completedAt": None},
                        {"key": "visa_approved", "label": "Visa Approved", "completedAt": None},
                    ],
                    "createdAt": "2026-12-12T09:45:00+06:00",
                    "updatedAt": "2026-12-15T16:20:00+06:00",
                },
            }
            self.order_sequence = len(self.applications)

            self.agents = {
                aid: {
                    "id": aid,
                    "codename": codename,
                    "specialty": specialty,
                    "languages": list(languages),
                    "tone": tone,
                    "enabledSkills": list(skills),
                    "status": status,
                    "visaLawsSyncedAt": None,
                }
                for (aid, codename, specialty, languages, tone, skills, status) in seed_data.AGENT_SEED
            }

            self.calls = {c["id"]: camel_keys(copy.deepcopy(c)) for c in seed_data.CALL_SEED}
            self.handoffs = {h["id"]: camel_keys(copy.deepcopy(h)) for h in seed_data.HANDOFF_SEED}
            self.consultations = {c["id"]: camel_keys(copy.deepcopy(c)) for c in seed_data.CONSULTATION_SEED}
            self.revenue_base = copy.deepcopy(seed_data.REVENUE_BASE_SEED)
            self.new_order_revenue_usd = 0.0
            self.autopilot = {"enabled": False, "killed": False, "tasks": copy.deepcopy(seed_data.AUTOPILOT_TASK_SEED)}
            self.sip_events = []
            self.permission_overrides = {}
            self.payments = {}
            self.whatsapp_log = []
            self.agency = {
                "employers": {r["id"]: copy.deepcopy(r) for r in agency_seed.EMPLOYERS},
                "file_cases": {r["id"]: copy.deepcopy(r) for r in agency_seed.FILE_CASES},
                "installments": {r["id"]: copy.deepcopy(r) for r in agency_seed.INSTALLMENTS},
                "renewals": {r["id"]: copy.deepcopy(r) for r in agency_seed.RENEWALS},
                "inbox_threads": {r["id"]: copy.deepcopy(r) for r in agency_seed.INBOX_THREADS},
                "audit_log": {r["id"]: copy.deepcopy(r) for r in agency_seed.AUDIT_LOG},
                "vault_documents": {},
                "refusal_analyses": {},
                "evisa_sessions": {},
            }

    # ── countries ──────────────────────────────────────────────
    def list_countries(self) -> list[dict]:
        return copy.deepcopy(self.countries)

    def get_country(self, iso2: str) -> dict | None:
        target = iso2.upper()
        return copy.deepcopy(next((c for c in self.countries if c["iso2"] == target), None))

    # ── agency operational collections (Modules A–C) ───────────
    def list_agency(self, collection: str) -> list[dict]:
        with self._lock:
            rows = list(self.agency.setdefault(collection, {}).values())
        return sorted(copy.deepcopy(rows), key=lambda r: str(r.get("id", "")))

    def get_agency(self, collection: str, item_id: str) -> dict | None:
        with self._lock:
            row = self.agency.setdefault(collection, {}).get(item_id)
        return copy.deepcopy(row)

    def insert_agency(self, collection: str, record: dict) -> dict:
        with self._lock:
            bucket = self.agency.setdefault(collection, {})
            bucket[record["id"]] = copy.deepcopy(record)
        return copy.deepcopy(record)

    def update_agency(self, collection: str, item_id: str, **fields: Any) -> dict:
        with self._lock:
            bucket = self.agency.setdefault(collection, {})
            row = bucket[item_id]
            row.update(fields)
        return copy.deepcopy(row)

    # ── users / permissions ────────────────────────────────────
    def list_users(self) -> list[dict]:
        return copy.deepcopy(self.users)

    def get_permission_overrides(self, user_id: str) -> dict[str, bool]:
        return dict(self.permission_overrides.get(user_id, {}))

    def set_permission_override(self, user_id: str, permission: str, granted: bool) -> dict[str, bool]:
        with self._lock:
            overrides = self.permission_overrides.setdefault(user_id, {})
            overrides[permission] = granted
            return dict(overrides)

    # ── applications ───────────────────────────────────────────
    def list_applications(self, client_user_id: str | None = None) -> list[dict]:
        rows = [copy.deepcopy(a) for a in self.applications.values()]
        if client_user_id:
            rows = [a for a in rows if a.get("clientUserId") == client_user_id]
        return sorted(rows, key=lambda a: a["createdAt"], reverse=True)

    def get_application(self, app_id: str) -> dict | None:
        row = self.applications.get(app_id)
        return copy.deepcopy(row) if row else None

    def insert_application(self, record: dict) -> dict:
        with self._lock:
            self.order_sequence += 1
            stored = copy.deepcopy(record)
            self.applications[stored["id"]] = stored
            return copy.deepcopy(stored)

    def next_order_id(self) -> str:
        return f"BSS-{90420 + self.order_sequence + 1}"

    def update_application(self, app_id: str, **fields: Any) -> dict:
        with self._lock:
            row = self.applications[app_id]
            row.update(fields)
            row["updatedAt"] = now_iso()
            return copy.deepcopy(row)

    # ── fulfillment assets ─────────────────────────────────────
    def insert_fulfillment(self, asset: dict) -> dict:
        with self._lock:
            bucket = self.fulfillments.setdefault(asset["applicationId"], [])
            stored = copy.deepcopy(asset)
            bucket.append(stored)
            return copy.deepcopy(stored)

    def list_fulfillments(self, app_id: str) -> list[dict]:
        return copy.deepcopy(self.fulfillments.get(app_id, []))

    # ── office consultations ───────────────────────────────────
    def list_consultations(self, client_user_id: str | None = None) -> list[dict]:
        rows = [copy.deepcopy(c) for c in self.consultations.values()]
        if client_user_id:
            rows = [c for c in rows if c.get("clientUserId") == client_user_id]
        return sorted(rows, key=lambda c: c["slotStart"])

    def insert_consultation(self, record: dict) -> dict:
        with self._lock:
            stored = copy.deepcopy(record)
            self.consultations[stored["id"]] = stored
            return copy.deepcopy(stored)

    def find_consultation_by_pass(self, pass_code: str) -> dict | None:
        code = pass_code.strip().upper()
        return copy.deepcopy(next((c for c in self.consultations.values() if c["qrPass"]["passCode"] == code), None))

    def mark_checked_in(self, consultation_id: str, ts: str) -> dict:
        with self._lock:
            row = self.consultations[consultation_id]
            row["checkedInAt"] = ts
            return copy.deepcopy(row)

    # ── handoffs ───────────────────────────────────────────────
    def list_handoffs(self, department: str | None = None) -> list[dict]:
        rows = [copy.deepcopy(h) for h in self.handoffs.values()]
        if department:
            rows = [h for h in rows if h.get("department") == department]
        return sorted(rows, key=lambda h: h["createdAt"], reverse=True)

    def get_handoff(self, ticket_id: str) -> dict | None:
        row = self.handoffs.get(ticket_id)
        return copy.deepcopy(row) if row else None

    def insert_handoff(self, record: dict) -> dict:
        with self._lock:
            stored = copy.deepcopy(record)
            self.handoffs[stored["id"]] = stored
            return copy.deepcopy(stored)

    def update_handoff(self, ticket_id: str, **fields: Any) -> dict:
        with self._lock:
            row = self.handoffs[ticket_id]
            row.update(fields)
            row["updatedAt"] = now_iso()
            return copy.deepcopy(row)

    # ── voice swarm ────────────────────────────────────────────
    def list_agents(self) -> list[dict]:
        return copy.deepcopy(list(self.agents.values()))

    def get_agent(self, agent_id: str) -> dict | None:
        row = self.agents.get(agent_id)
        return copy.deepcopy(row) if row else None

    def update_agent(self, agent_id: str, **fields: Any) -> dict:
        with self._lock:
            row = self.agents[agent_id]
            row.update(fields)
            return copy.deepcopy(row)

    def list_calls(self, status: str | None = None) -> list[dict]:
        rows = [copy.deepcopy(c) for c in self.calls.values()]
        if status:
            rows = [c for c in rows if c.get("status") == status]
        return sorted(rows, key=lambda c: c["startedAt"], reverse=True)

    def get_call(self, call_id: str) -> dict | None:
        row = self.calls.get(call_id)
        return copy.deepcopy(row) if row else None

    def upsert_call(self, record: dict) -> dict:
        with self._lock:
            stored = copy.deepcopy(record)
            self.calls[stored["id"]] = stored
            return copy.deepcopy(stored)

    def list_sip_events(self) -> list[dict]:
        return copy.deepcopy(self.sip_events)

    def insert_sip_event(self, event: dict) -> dict:
        with self._lock:
            stored = copy.deepcopy(event)
            self.sip_events.append(stored)
            return copy.deepcopy(stored)

    # ── revenue ────────────────────────────────────────────────
    def record_order_revenue(self, amount_usd: float) -> None:
        with self._lock:
            self.new_order_revenue_usd += float(amount_usd)

    def revenue_snapshot(self, period: str) -> dict:
        base = self.revenue_base.get(period) or self.revenue_base["today"]
        return compute_revenue_snapshot(
            period,
            base_gross_usd=base["base_gross_usd"],
            staff_salary_usd=base["staff_salary_usd"],
            ai_vendor_cost_usd=base["ai_vendor_cost_usd"],
            b2b_fulfillment_cost_usd=base["b2b_fulfillment_cost_usd"],
            new_order_revenue_usd=self.new_order_revenue_usd,
        )

    # ── autopilot ──────────────────────────────────────────────
    def autopilot_state(self) -> dict:
        return copy.deepcopy(self.autopilot)

    def set_autopilot_enabled(self, enabled: bool) -> dict:
        with self._lock:
            if self.autopilot.get("killed") and enabled:
                raise ValueError("Founder Voice-Clone Autopilot is globally kill-switched; re-arm requires super_admin via /admin/autopilot/kill")
            self.autopilot["enabled"] = bool(enabled)
            return copy.deepcopy(self.autopilot)

    def kill_autopilot(self) -> dict:
        with self._lock:
            self.autopilot["killed"] = True
            self.autopilot["enabled"] = False
            return copy.deepcopy(self.autopilot)

    def unkill_autopilot(self) -> dict:
        with self._lock:
            self.autopilot["killed"] = False
            return copy.deepcopy(self.autopilot)

    # ── attendance ─────────────────────────────────────────────
    def list_attendance(self) -> list[dict]:
        return copy.deepcopy(self.attendance)

    # ── payments & notifications ───────────────────────────────
    def record_payment(self, record: dict) -> dict:
        with self._lock:
            stored = copy.deepcopy(record)
            self.payments[stored["tranId"]] = stored
            return copy.deepcopy(stored)

    def get_payment_by_tran(self, tran_id: str) -> dict | None:
        row = self.payments.get(tran_id)
        return copy.deepcopy(row) if row else None

    def record_whatsapp(self, record: dict) -> dict:
        with self._lock:
            stored = copy.deepcopy(record)
            self.whatsapp_log.append(stored)
            return copy.deepcopy(stored)

    def list_whatsapp(self) -> list[dict]:
        return copy.deepcopy(self.whatsapp_log)


class SupabaseStore(InMemoryStore):
    """
    Supabase-backed store. Table reads/writes go through the service-role
    client for the schema in supabase/migrations/001; volatile runtime
    state (autopilot, revenue counters, overrides) is inherited from the
    in-memory implementation.
    """

    def __init__(self, url: str, service_key: str) -> None:
        super().__init__()
        from supabase import create_client

        self.mode = "supabase"
        self._sb = create_client(url, service_key)

    # countries — read-through
    def list_countries(self) -> list[dict]:
        try:
            res = self._sb.table("countries").select("*").execute()
            rows = res.data or []
            if rows:
                return rows
        except Exception:
            pass
        return super().list_countries()

    # applications — write-through
    def insert_application(self, record: dict) -> dict:
        stored = super().insert_application(record)
        try:
            self._sb.table("applications").upsert(stored).execute()
        except Exception:
            pass
        return stored

    def update_application(self, app_id: str, **fields: Any) -> dict:
        stored = super().update_application(app_id, **fields)
        try:
            self._sb.table("applications").upsert(stored).execute()
        except Exception:
            pass
        return stored

    def insert_fulfillment(self, asset: dict) -> dict:
        stored = super().insert_fulfillment(asset)
        try:
            self._sb.table("fulfillment_assets").upsert(stored).execute()
        except Exception:
            pass
        return stored

    def insert_consultation(self, record: dict) -> dict:
        stored = super().insert_consultation(record)
        try:
            self._sb.table("office_consultations").upsert(stored).execute()
        except Exception:
            pass
        return stored

    def insert_handoff(self, record: dict) -> dict:
        stored = super().insert_handoff(record)
        try:
            self._sb.table("handoff_tickets").upsert(stored).execute()
        except Exception:
            pass
        return stored

    def update_handoff(self, ticket_id: str, **fields: Any) -> dict:
        stored = super().update_handoff(ticket_id, **fields)
        try:
            self._sb.table("handoff_tickets").upsert(stored).execute()
        except Exception:
            pass
        return stored

    def update_agent(self, agent_id: str, **fields: Any) -> dict:
        stored = super().update_agent(agent_id, **fields)
        try:
            self._sb.table("voice_agents").upsert(stored).execute()
        except Exception:
            pass
        return stored

    CALL_EVENT = "call_log"

    def upsert_call(self, record: dict) -> dict:
        """Keep the call in memory and snapshot it durably.

        voice_call_logs cannot hold this record (its status is a fixed enum and
        it has no direction/purpose/recording columns), so each change is
        appended to realtime_events, which the service role may write. Reads
        take the newest snapshot per call, so history survives every deploy.
        """
        stored = super().upsert_call(record)
        try:
            self._sb.table("realtime_events").insert({
                "event_type": self.CALL_EVENT,
                "payload": stored,
            }).execute()
        except Exception as exc:
            log.warning("call history not persisted: %s", exc)
        return stored

    def _snapshots(self, limit: int = 400) -> dict[str, dict]:
        """Newest snapshot per call id, from the durable event log."""
        rows: dict[str, dict] = {}
        try:
            res = (
                self._sb.table("realtime_events")
                .select("payload")
                .eq("event_type", self.CALL_EVENT)
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
        except Exception as exc:
            log.warning("call history unreadable: %s", exc)
            return rows
        for row in res.data or []:
            payload = row.get("payload") or {}
            call_id = payload.get("id")
            if call_id and call_id not in rows:
                rows[call_id] = payload
        return rows

    def list_calls(self, status: str | None = None) -> list[dict]:
        merged = {**self._snapshots(), **{k: v for k, v in self.calls.items()}}
        rows = [copy.deepcopy(c) for c in merged.values()]
        if status:
            rows = [c for c in rows if c.get("status") == status]
        return sorted(rows, key=lambda c: c.get("startedAt") or "", reverse=True)

    def get_call(self, call_id: str) -> dict | None:
        found = super().get_call(call_id)
        if found:
            return found
        return self._snapshots().get(call_id)


_store: InMemoryStore | None = None


def get_store() -> InMemoryStore:
    global _store
    if _store is None:
        settings = get_settings()
        if settings.supabase_url and settings.supabase_service_role_key:
            try:
                _store = SupabaseStore(settings.supabase_url, settings.supabase_service_role_key)
            except Exception:
                _store = InMemoryStore()
        else:
            _store = InMemoryStore()
    return _store


def set_store(store: InMemoryStore | None) -> None:
    """Test hook — swap or reset the store singleton."""
    global _store
    _store = store
