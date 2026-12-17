"""
Office file lifecycle router — Module C: file stages (Docs Uploaded →
AI Fraud Screened → Form Auto-Filled → Filed → Delivered) with SLA data,
assigned officers and phone masking; plus 30/40/30 milestone installments
with TANIA voice reminders, the expiry renewal radar and the immutable
Super Admin audit log.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import Permission, Role, CurrentUser, get_current_user, require_permission
from app.models.schemas import InstallmentPayRequest, StageUpdateRequest
from app.services.agency_ops import append_audit, mask_record_phone
from app.services.events import broadcast
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/files", tags=["files"])

VALID_STAGES = ("docs_uploaded", "fraud_screened", "form_filled", "filed", "delivered")


@router.get("")
def list_cases(
    user: CurrentUser = Depends(require_permission(Permission.manage_files)),
) -> list[dict]:
    is_super = user.role == Role.super_admin
    return [mask_record_phone(row, is_super) for row in get_store().list_agency("file_cases")]


@router.post("/{case_id}/stage")
def advance_stage(
    case_id: str,
    payload: StageUpdateRequest,
    user: CurrentUser = Depends(require_permission(Permission.manage_files)),
) -> dict:
    store = get_store()
    if store.get_agency("file_cases", case_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown file case '{case_id}'")
    if payload.stage not in VALID_STAGES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"Unknown stage '{payload.stage}'")
    updated = store.update_agency("file_cases", case_id, stage=payload.stage, updatedAt=now_iso())
    append_audit(store, user.email or user.id, "file.stage", f"File case {case_id} -> {payload.stage}")
    broadcast("file_case_updated", {"case": updated})
    return updated


@router.get("/installments")
def list_installments(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    return get_store().list_agency("installments")


@router.post("/installments/{plan_id}/remind")
def send_reminder(
    plan_id: str,
    user: CurrentUser = Depends(require_permission(Permission.manage_files)),
) -> dict:
    store = get_store()
    plan = store.get_agency("installments", plan_id)
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown installment plan '{plan_id}'")
    updated = store.update_agency("installments", plan_id, remindersSent=plan["remindersSent"] + 1)
    append_audit(store, user.email or user.id, "installment.reminder", f"TANIA voice reminder queued for {plan['clientName']}")
    broadcast("installment_updated", {"installment": updated})
    return updated


@router.post("/installments/{plan_id}/pay")
def pay_installment(
    plan_id: str,
    payload: InstallmentPayRequest,
    user: CurrentUser = Depends(require_permission(Permission.manage_files)),
) -> dict:
    store = get_store()
    plan = store.get_agency("installments", plan_id)
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown installment plan '{plan_id}'")
    if payload.index < 0 or payload.index >= len(plan["schedule"]):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Milestone index out of range")
    schedule = [
        {**row, "paidAt": now_iso()} if i == payload.index else row
        for i, row in enumerate(plan["schedule"])
    ]
    updated = store.update_agency("installments", plan_id, schedule=schedule)
    append_audit(store, user.email or user.id, "installment.paid", f"Installment {payload.index + 1} marked paid for {plan_id}")
    broadcast("installment_updated", {"installment": updated})
    return updated


@router.get("/renewals")
def list_renewals(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    return get_store().list_agency("renewals")


@router.get("/audit-log")
def audit_log(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    if user.role != Role.super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="RBAC denied: audit log is Super Admin only",
        )
    return list(reversed(get_store().list_agency("audit_log")))
