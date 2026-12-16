"""
Agency operational engines (Modules A–C) — backend mirror of
``src/services/engines.ts``. Pure, deterministic, dependency-free
functions shared by the document/vault, e-Visa bot, B2B and file routers.
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Any

MONTH_MS = 30 * 24 * 3600 * 1000

VAULT_DOC_LABELS: dict[str, str] = {
    "passport": "Passport Bio Page",
    "photo": "Biometric Photo",
    "bank_statement": "Bank Statement",
    "nid": "NID / Trade License",
    "refusal_letter": "Prior Refusal Letter",
}

REFUSAL_CLAUSES: dict[str, str] = {
    "FR": "Schengen Visa Code Art. 32(1)(a) — insufficient justification for the purpose and conditions of the stay",
    "DE": "Schengen Visa Code Art. 32(1)(a) — insufficient justification for the purpose and conditions of the stay",
    "US": "INA 214(b) — failure to overcome the presumption of immigrant intent",
    "GB": "Appendix V, para 9(a) — not satisfied you will leave the UK at the end of your visit",
}

EVIDENCE_CHECKLIST: list[str] = [
    "Employment verification letter + 6-month salary slips",
    "Bank statements (last 6 months) with healthy closing balance",
    "Property/asset proof and family ties documentation",
    "Day-by-day itinerary with confirmed accommodation",
    "Cover letter addressing each ground of the previous refusal",
]


def _months_between(a: datetime, b: datetime) -> float:
    return (b - a).total_seconds() * 1000 / MONTH_MS


def screen_document(
    kind: str,
    meta: dict[str, Any],
    ctx: dict[str, Any],
) -> dict[str, Any]:
    """AI fraud & error screening — deterministic demo engine mirror."""
    now = datetime.now(timezone.utc)
    file_name = str(meta.get("fileName", ""))
    file_size = int(meta.get("fileSize", 0))
    file_type = str(meta.get("fileType", ""))
    applicant_name = str(ctx.get("applicantName", ""))

    flags: list[dict[str, Any]] = []

    def flag(severity: str, code: str, message: str) -> None:
        flags.append(
            {
                "id": f"flag-{len(flags) + 1}-{code}",
                "severity": severity,
                "code": code,
                "message": message,
            }
        )

    allowed_types = ("application/pdf", "image/jpeg", "image/png")
    allowed_ext = (".pdf", ".jpg", ".jpeg", ".png")
    if file_type not in allowed_types and not file_name.lower().endswith(allowed_ext):
        flag("blocker", "unsupported_type", "Re-upload Required: only PDF, JPG or PNG files are accepted.")
    if file_size == 0:
        flag("blocker", "empty_file", "Re-upload Required: the file is empty.")
    elif file_size < 25_000 and kind in ("passport", "bank_statement"):
        flag("warning", "suspected_blur", "Quality Alert: scan looks blurry/unreadable — re-upload a clearer scan.")
    if file_size > 12_000_000:
        flag("warning", "oversized", "Quality Alert: file is unusually large — compress below 12MB.")

    expiry = str(ctx.get("passportExpiry", ""))
    if kind == "passport" and expiry:
        try:
            exp = datetime.fromisoformat(expiry.replace("Z", "+00:00"))
            months = _months_between(now, exp)
            if months < 0:
                flag("blocker", "passport_expired", "Re-upload Required: passport has already expired.")
            elif months < 6:
                flag(
                    "blocker",
                    "passport_expiring",
                    f"Re-upload Required: Passport expires in {max(1, round(months))} months.",
                )
        except ValueError:
            pass

    extracted = applicant_name or None
    base = file_name.lower().rsplit(".", 1)[0]
    if "name-" in base:
        token = base.split("name-", 1)[1].split("-")
        extracted = " ".join(token)
    if kind in ("bank_statement", "nid") and extracted and applicant_name:
        if extracted.lower() != applicant_name.lower():
            flag(
                "warning",
                "name_mismatch",
                f"Anomaly Alert: Bank statement name mismatch ({extracted}).",
            )
    if kind == "bank_statement" and file_size % 7 == 0:
        flag("warning", "balance_anomaly", "Anomaly Alert: bank statement balance/metadata anomaly — officer review required.")
    if kind == "refusal_letter":
        flag("info", "refusal_received", "Prior refusal letter received — run the Refusal Rescue Analyzer.")

    blockers = [f for f in flags if f["severity"] == "blocker"]
    return {
        "passed": not blockers,
        "flags": flags,
        "checkedAt": now.isoformat(timespec="seconds"),
        "extractedName": extracted,
    }


def analyze_refusal(iso2: str, country_name: str, applicant_name: str) -> dict[str, Any]:
    clause = REFUSAL_CLAUSES.get(
        iso2,
        "Generic refusal — insufficient documentation of purpose, means of support or intent to return",
    )
    rebuttal = (
        f"Dear Visa Officer,\n\n"
        f"I respectfully request a review of the refusal issued to {applicant_name} for {country_name}. "
        f"The previous decision cited: {clause}.\n\n"
        "This re-application directly addresses each ground: verified employment and income, "
        "consistently funded bank statements, confirmed accommodation and a fully costed day-by-day "
        "itinerary are enclosed, along with strong family and professional ties to the home country.\n\n"
        f"I kindly ask you to reconsider the application on its strengthened merits.\n\nSincerely,\n{applicant_name}"
    )
    return {
        "iso2": iso2,
        "countryName": country_name,
        "applicantName": applicant_name,
        "clause": clause,
        "rebuttalLetter": rebuttal,
        "evidenceChecklist": EVIDENCE_CHECKLIST,
        "analyzedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


def compute_approval_score(inputs: dict[str, Any]) -> dict[str, Any]:
    """Pre-submission approval probability 5–99% with factors + advice."""
    factors: list[dict[str, Any]] = []
    recommendations: list[str] = []
    score = 50.0

    def add(label: str, weight: float, verdict: str, advice: str | None = None) -> None:
        nonlocal score
        score += weight
        factors.append({"label": label, "weight": weight, "verdict": verdict})
        if advice and weight < 0:
            recommendations.append(advice)

    months = float(inputs.get("passportValidityMonths", 0))
    add(
        "Passport validity",
        12 if months >= 24 else -10,
        f"{round(months)} months remaining",
        "Renew the passport — most embassies require 6–12 months validity beyond travel.",
    )
    trips = float(inputs.get("travelHistoryCount", 0))
    add(
        "Travel history",
        min(12.0, trips * 3) if trips > 0 else -6,
        f"{round(trips)} previous international trips",
        "Travel to a visa-friendly country first to build a clean travel history.",
    )
    balance = float(inputs.get("bankBalanceUsd", 0))
    add(
        "Financial standing",
        12 if balance >= 5000 else 4 if balance >= 2000 else -8,
        f"${round(balance):,} bank balance",
        "Build a 6-month bank statement showing a stable, growing closing balance.",
    )
    employment = float(inputs.get("employmentYears", 0))
    add(
        "Employment ties",
        10 if employment >= 2 else 2 if employment >= 1 else -8,
        f"{round(employment, 1)} years in current employment",
        "An employment verification letter with approved leave strongly evidences ties to home.",
    )
    refusals = float(inputs.get("priorRefusals", 0))
    if refusals > 0:
        add(
            "Prior refusals",
            -12 * min(refusals, 3),
            f"{round(refusals)} prior refusal(s)",
            "Use the Refusal Rescue Analyzer and submit a targeted rebuttal letter.",
        )
    open_flags = float(inputs.get("openFlags", 0))
    if open_flags > 0:
        add(
            "Open screening flags",
            -6 * min(open_flags, 4),
            f"{round(open_flags)} unresolved document flag(s)",
            "Clear every AI screening flag before submitting to the embassy.",
        )

    score = max(5.0, min(99.0, round(score)))
    band = "High Approval Chance" if score >= 90 else "Moderate" if score >= 75 else "Risk"
    if score < 90 and not recommendations:
        recommendations.append("Address the weakest factor above to push the probability above 90%.")
    return {"score": score, "band": band, "factors": factors, "recommendations": recommendations}


def mask_phone(phone: str, can_see_full: bool) -> str:
    """Anti-fraud privacy: +88017****89 style masking for non-super-admins."""
    if can_see_full:
        return phone
    digits = re.sub(r"\D", "", phone)
    if len(digits) < 7:
        return re.sub(r"\d", "*", phone)
    return f"{phone.strip()[:6]}****{digits[-2:]}"


def build_embassy_pack(input_data: dict[str, Any]) -> dict[str, Any]:
    """Auto-generated embassy pack — form sheet, 5-day itinerary, cover letter."""
    applicant = str(input_data.get("applicantName", "the applicant"))
    country_name = str(input_data.get("countryName", input_data.get("iso2", "")))
    today = datetime.now(timezone.utc)
    form_rows = [
        {"label": "Full name", "value": applicant},
        {"label": "Passport number", "value": str(input_data.get("passportNumber", "")) or "Provided at filing"},
        {"label": "Nationality", "value": str(input_data.get("nationalityIso2", ""))},
        {"label": "Date of birth", "value": str(input_data.get("dateOfBirth", "")) or "Provided at filing"},
        {"label": "Passport expiry", "value": str(input_data.get("passportExpiry", "")) or "Provided at filing"},
        {"label": "Destination", "value": country_name},
        {"label": "Visa category", "value": str(input_data.get("categoryLabel", "Tourist / Short Stay"))},
        {"label": "Purpose of stay", "value": "Tourism / short stay"},
        {"label": "Arrival date", "value": (today + timedelta(days=7)).strftime("%d %b %Y")},
        {"label": "Departure date", "value": (today + timedelta(days=11)).strftime("%d %b %Y")},
        {"label": "Accommodation", "value": "Confirmed hotel (see voucher)"},
        {"label": "Means of support", "value": "Self-funded — see bank statements"},
    ]
    activities = [
        "Arrival, transfer to hotel, neighbourhood orientation",
        "City highlights + confirmed meetings/attractions",
        "Business/cultural programme per itinerary",
        "Free day — shopping & local experiences",
        "Departure preparation and transfer to airport",
    ]
    itinerary = [
        f"Day {i + 1} ({(today + timedelta(days=7 + i)).strftime('%d %b')}): {activities[i]}"
        for i in range(min(5, int(input_data.get("maxStayDays", 5)) or 5))
    ]
    cover = (
        f"Dear Visa Officer,\n\nI, {applicant}, respectfully submit this application for a "
        f"{input_data.get('categoryLabel', 'Tourist / Short Stay')} visa for {country_name}. "
        "My travel dates, accommodation and full financial documentation are enclosed, together "
        "with a confirmed day-by-day itinerary.\n\nI confirm that I will respect the visa validity "
        "and return to my home country at the end of the stay.\n\nYours faithfully,\n" + applicant
    )
    return {"formPreview": form_rows, "itinerary": itinerary, "coverLetter": cover}
