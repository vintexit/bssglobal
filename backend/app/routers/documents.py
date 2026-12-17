"""
Documents router — Module A: multi-document vault with AI fraud/error
screening, Visa Refusal Rescue analyzer, approval probability and the
auto-generated embassy pack. Mirrors ``DocumentVaultPanel`` +
``src/services/engines.ts``.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    CurrentUser,
    Permission,
    get_current_user,
    require_permission,
)
from app.models.schemas import (
    ApprovalScoreRequest,
    EmbassyPackRequest,
    RefusalRequest,
    VaultUploadRequest,
)
from app.services.agency_engines import (
    analyze_refusal,
    build_embassy_pack,
    compute_approval_score,
    screen_document,
)
from app.services.agency_ops import append_audit, new_id
from app.services.events import broadcast
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/documents", tags=["documents"])

ALLOWED_KINDS = ("passport", "photo", "bank_statement", "nid", "refusal_letter")


@router.get("")
def list_documents(
    user: CurrentUser = Depends(require_permission(Permission.manage_files)),
) -> list[dict]:
    return get_store().list_agency("vault_documents")


@router.post("/screen", status_code=status.HTTP_201_CREATED)
def upload_and_screen(
    payload: VaultUploadRequest, user: CurrentUser = Depends(get_current_user)
) -> dict:
    store = get_store()
    if payload.kind not in ALLOWED_KINDS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unknown document kind '{payload.kind}'",
        )
    meta = {"fileName": payload.meta.file_name, "fileSize": payload.meta.file_size, "fileType": payload.meta.file_type}
    ctx = {
        "applicantName": payload.ctx.applicant_name,
        "passportExpiry": payload.ctx.passport_expiry,
        "dateOfBirth": payload.ctx.date_of_birth,
    }
    screening = screen_document(payload.kind, meta, ctx)
    record = {
        "id": new_id(f"doc-{payload.kind}"),
        "kind": payload.kind,
        "fileName": meta["fileName"],
        "fileSize": meta["fileSize"],
        "fileType": meta["fileType"],
        "uploadedAt": now_iso(),
        "previewDataUrl": None,
        "screening": screening,
    }
    stored = store.insert_agency("vault_documents", record)
    append_audit(
        store,
        user.email or user.id,
        "vault.screen",
        f"AI fraud screening: {payload.kind} '{meta['fileName']}' -> "
        f"{len(screening['flags'])} flag(s), {'passed' if screening['passed'] else 'blocked'}",
    )
    broadcast("vault_document_created", {"document": stored})
    return stored


@router.post("/refusal-analysis")
def refusal_analysis(
    payload: RefusalRequest, user: CurrentUser = Depends(get_current_user)
) -> dict:
    store = get_store()
    country = store.get_country(payload.iso2)
    analysis = analyze_refusal(
        payload.iso2.upper(), country["name"] if country else payload.iso2, payload.applicant_name
    )
    stored = store.insert_agency(
        "refusal_analyses",
        {
            "id": new_id("ref"),
            **analysis,
        },
    )
    append_audit(store, user.email or user.id, "refusal.analyze", f"Refusal Rescue: {payload.iso2} -> {analysis['clause'][:40]}…")
    broadcast("refusal_analysis_created", {"analysis": stored})
    return stored


@router.post("/approval-score")
def approval_score(
    payload: ApprovalScoreRequest, user: CurrentUser = Depends(get_current_user)
) -> dict:
    return compute_approval_score(
        {
            "passportValidityMonths": payload.passport_validity_months,
            "travelHistoryCount": payload.travel_history_count,
            "bankBalanceUsd": payload.bank_balance_usd,
            "employmentYears": payload.employment_years,
            "priorRefusals": payload.prior_refusals,
            "openFlags": payload.open_flags,
        }
    )


@router.post("/embassy-pack")
def embassy_pack(payload: EmbassyPackRequest, user: CurrentUser = Depends(get_current_user)) -> dict:
    store = get_store()
    country = store.get_country(payload.iso2)
    return build_embassy_pack(
        {
            "applicantName": payload.applicant_name,
            "passportNumber": payload.passport_number,
            "nationalityIso2": payload.nationality_iso2,
            "dateOfBirth": payload.date_of_birth,
            "passportExpiry": payload.passport_expiry,
            "countryName": country["name"] if country else payload.iso2.upper(),
            "iso2": payload.iso2.upper(),
            "categoryLabel": payload.category_label,
            "maxStayDays": 5,
        }
    )
