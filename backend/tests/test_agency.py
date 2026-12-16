"""Agency operational engines (Modules A–C) — router + engine mirror tests."""

from __future__ import annotations

import re

from app.core.security import Role
from app.services.agency_engines import (
    analyze_refusal,
    compute_approval_score,
    mask_phone,
    screen_document,
)


# ── pure engine mirrors ───────────────────────────────────────


def test_screen_document_flags_expiring_passport() -> None:
    result = screen_document(
        "passport",
        {"fileName": "passport.pdf", "fileSize": 400_000, "fileType": "application/pdf"},
        {"applicantName": "Nusrat Jahan", "passportExpiry": "2027-03-01T00:00:00+00:00", "dateOfBirth": ""},
    )
    assert result["passed"] is False
    assert any(f["code"] == "passport_expiring" for f in result["flags"])
    assert any("Re-upload Required: Passport expires" in f["message"] for f in result["flags"])


def test_screen_document_name_mismatch_alert() -> None:
    result = screen_document(
        "bank_statement",
        {"fileName": "name-john-doe.pdf", "fileSize": 480_001, "fileType": "application/pdf"},
        {"applicantName": "Nusrat Jahan", "passportExpiry": "", "dateOfBirth": ""},
    )
    assert result["extractedName"] == "john doe"
    assert any(f["code"] == "name_mismatch" for f in result["flags"])
    assert any("Anomaly Alert: Bank statement name mismatch" in f["message"] for f in result["flags"])


def test_analyze_refusal_clauses() -> None:
    schengen = analyze_refusal("FR", "France", "Kamal Hossain")
    assert "Art. 32(1)(a)" in schengen["clause"]
    us = analyze_refusal("US", "United States", "Kamal Hossain")
    assert "214(b)" in us["clause"]
    uk = analyze_refusal("GB", "United Kingdom", "Kamal Hossain")
    assert "Appendix V" in uk["clause"]
    assert len(schengen["evidenceChecklist"]) >= 4
    assert "Kamal Hossain" in schengen["rebuttalLetter"]


def test_approval_score_bands() -> None:
    strong = compute_approval_score(
        {
            "passportValidityMonths": 48,
            "travelHistoryCount": 6,
            "bankBalanceUsd": 12_000,
            "employmentYears": 5,
            "priorRefusals": 0,
            "openFlags": 0,
        }
    )
    assert strong["band"] == "High Approval Chance"
    assert 90 <= strong["score"] <= 99
    weak = compute_approval_score(
        {
            "passportValidityMonths": 4,
            "travelHistoryCount": 0,
            "bankBalanceUsd": 800,
            "employmentYears": 0,
            "priorRefusals": 2,
            "openFlags": 3,
        }
    )
    assert weak["band"] == "Risk"
    assert 5 <= weak["score"] < 75
    assert len(weak["recommendations"]) >= 2


def test_mask_phone_hides_middle() -> None:
    assert mask_phone("+8801712345678", False) == "+88017****78"
    assert mask_phone("+8801712345678", True) == "+8801712345678"
    assert re.fullmatch(r"\+88017\*{4}\d{2}", mask_phone("+8801712345678", False))


# ── routers ───────────────────────────────────────────────────


def test_documents_screen_endpoint_creates_flagged_vault_record(client, auth_headers) -> None:
    headers = auth_headers(Role.super_admin)
    res = client.post(
        "/documents/screen",
        json={
            "kind": "passport",
            "meta": {"fileName": "passport.pdf", "fileSize": 400_000, "fileType": "application/pdf"},
            "ctx": {"applicantName": "Nusrat Jahan", "passportExpiry": "2027-03-01T00:00:00+00:00"},
        },
        headers=headers,
    )
    assert res.status_code == 201
    body = res.json()
    assert body["kind"] == "passport"
    assert body["screening"]["passed"] is False
    listing = client.get("/documents", headers=headers).json()
    assert any(d["id"] == body["id"] for d in listing)


def test_documents_refusal_analysis_and_embassy_pack(client, auth_headers) -> None:
    headers = auth_headers(Role.super_admin)
    res = client.post(
        "/documents/refusal-analysis",
        json={"iso2": "FR", "applicantName": "Kamal Hossain"},
        headers=headers,
    )
    assert res.status_code == 200
    assert "Art. 32(1)(a)" in res.json()["clause"]

    pack = client.post(
        "/documents/embassy-pack",
        json={"applicantName": "Kamal Hossain", "iso2": "FR"},
        headers=headers,
    ).json()
    assert {row["label"] for row in pack["formPreview"]} >= {"Full name", "Destination"}
    assert len(pack["itinerary"]) == 5
    assert "Kamal Hossain" in pack["coverLetter"]

    score = client.post(
        "/documents/approval-score",
        json={"passportValidityMonths": 48, "travelHistoryCount": 4, "bankBalanceUsd": 8000, "employmentYears": 3},
        headers=headers,
    ).json()
    assert 5 <= score["score"] <= 99


def test_evisa_bot_full_flow(client, auth_headers) -> None:
    headers = auth_headers(Role.super_admin)
    launch = client.post(
        "/evisa-bot/sessions",
        json={"iso2": "AE", "applicantName": "Tariqul Islam"},
        headers=headers,
    )
    assert launch.status_code == 201
    session_id = launch.json()["id"]

    # RBAC: visa consultants cannot drive the bot
    denied = client.post(
        "/evisa-bot/sessions",
        json={"iso2": "AE", "applicantName": "X"},
        headers=auth_headers(Role.visa_consultant),
    )
    assert denied.status_code == 403

    for _ in range(6):
        client.post(f"/evisa-bot/sessions/{session_id}/advance", headers=headers)
    session = client.get("/evisa-bot/sessions", headers=headers).json()[0]
    assert session["status"] == "awaiting_approval"

    approved = client.post(f"/evisa-bot/sessions/{session_id}/approve", headers=headers).json()
    assert approved["status"] == "polling"
    delivered = client.post(f"/evisa-bot/sessions/{session_id}/poll", headers=headers).json()
    assert delivered["status"] == "delivered"
    assert any(s["label"] == "e-Visa PDF delivered" for s in delivered["steps"])


def test_b2b_employer_actions(client, auth_headers) -> None:
    headers = auth_headers(Role.work_permit_officer)
    employers = client.get("/b2b/employers", headers=headers).json()
    assert len(employers) >= 5
    emp_id = employers[0]["id"]
    batch = client.post(f"/b2b/employers/{emp_id}/batch", json={"candidates": 5}, headers=headers).json()
    assert batch["batches"] == employers[0]["batches"] + 1
    assert batch["quotaUsed"] <= batch["quotaTotal"]
    settled = client.post(f"/b2b/employers/{emp_id}/settle", json={"usd": 1000}, headers=headers).json()
    assert settled["commissionBalanceUsd"] == employers[0]["commissionBalanceUsd"] - 1000
    letter = client.post(f"/b2b/employers/{emp_id}/demand-letter", json={"status": "expired"}, headers=headers).json()
    assert letter["demandLetter"] == "expired"


def test_files_stage_masking_and_installments(client, auth_headers) -> None:
    staff = auth_headers(Role.visa_consultant)
    admin = auth_headers(Role.super_admin)

    masked = client.get("/files", headers=staff).json()
    assert all("***" in row["clientPhone"] for row in masked)
    full = client.get("/files", headers=admin).json()
    assert all("***" not in row["clientPhone"] for row in full)

    case_id = full[0]["id"]
    res = client.post(f"/files/{case_id}/stage", json={"stage": "filed"}, headers=staff)
    assert res.status_code == 200
    assert res.json()["stage"] == "filed"

    plans = client.get("/files/installments", headers=staff).json()
    plan = plans[0]
    reminder = client.post(f"/files/installments/{plan['id']}/remind", headers=staff).json()
    assert reminder["remindersSent"] == plan["remindersSent"] + 1
    paid = client.post(f"/files/installments/{plan['id']}/pay", json={"index": 1}, headers=staff).json()
    assert paid["schedule"][1]["paidAt"] is not None

    renewals = client.get("/files/renewals", headers=staff).json()
    assert len(renewals) >= 4

    denied = client.get("/files/audit-log", headers=staff)
    assert denied.status_code == 403
    audit = client.get("/files/audit-log", headers=admin).json()
    assert any(entry["action"] == "file.stage" for entry in audit)
    assert any(entry["action"] == "installment.reminder" for entry in audit)


def test_inbox_sync_triggers_screening(client, auth_headers) -> None:
    headers = auth_headers(Role.super_admin)
    threads = client.get("/inbox/threads", headers=auth_headers(Role.visa_consultant)).json()
    assert all("***" in t["clientPhone"] for t in threads)
    thread = next(t for t in threads if t["id"] == "thr-001")
    message = next(m for m in thread["messages"] if m["attachmentKind"] == "passport")

    doc = client.post(
        f"/inbox/threads/{thread['id']}/messages/{message['id']}/sync",
        headers=headers,
    )
    assert doc.status_code == 201
    assert doc.json()["kind"] == "passport"
    assert "screening" in doc.json()

    conflict = client.post(
        f"/inbox/threads/{thread['id']}/messages/{message['id']}/sync",
        headers=headers,
    )
    assert conflict.status_code == 409

    updated = client.get("/inbox/threads", headers=headers).json()
    refreshed = next(t for t in updated if t["id"] == "thr-001")
    assert refreshed["unread"] == 0
    assert all(m["syncedToVault"] for m in refreshed["messages"] if m["id"] == message["id"])
