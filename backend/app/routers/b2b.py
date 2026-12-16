"""
B2B employer ledger router — Module C: quotas, demand letters, candidate
batches and commission balances (admin + cockpit board views).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.core.security import Permission, CurrentUser, require_permission
from app.models.schemas import BatchAssignRequest, DemandLetterRequest, SettlementRequest
from app.services.agency_ops import append_audit
from app.services.events import broadcast
from app.services.store import get_store

router = APIRouter(prefix="/b2b", tags=["b2b"])


@router.get("/employers")
def list_employers(
    user: CurrentUser = Depends(require_permission(Permission.manage_b2b)),
) -> list[dict]:
    return get_store().list_agency("employers")


@router.post("/employers/{employer_id}/batch", status_code=status.HTTP_200_OK)
def assign_batch(
    employer_id: str,
    payload: BatchAssignRequest,
    user: CurrentUser = Depends(require_permission(Permission.manage_b2b)),
) -> dict:
    store = get_store()
    employer = store.get_agency("employers", employer_id)
    if employer is None:
        return {"detail": f"Unknown employer '{employer_id}'"}
    updated = store.update_agency(
        "employers",
        employer_id,
        batches=employer["batches"] + 1,
        quotaUsed=min(employer["quotaTotal"], employer["quotaUsed"] + payload.candidates),
    )
    append_audit(store, user.email or user.id, "b2b.batch", f"Candidate batch (+{payload.candidates}) assigned to employer {employer_id}")
    broadcast("employer_updated", {"employer": updated})
    return updated


@router.post("/employers/{employer_id}/demand-letter")
def set_demand_letter(
    employer_id: str,
    payload: DemandLetterRequest,
    user: CurrentUser = Depends(require_permission(Permission.manage_b2b)),
) -> dict:
    store = get_store()
    if store.get_agency("employers", employer_id) is None:
        return {"detail": f"Unknown employer '{employer_id}'"}
    updated = store.update_agency("employers", employer_id, demandLetter=payload.status)
    append_audit(store, user.email or user.id, "b2b.demand_letter", f"Employer {employer_id} demand letter -> {payload.status}")
    broadcast("employer_updated", {"employer": updated})
    return updated


@router.post("/employers/{employer_id}/settle")
def settle_payment(
    employer_id: str,
    payload: SettlementRequest,
    user: CurrentUser = Depends(require_permission(Permission.manage_b2b)),
) -> dict:
    store = get_store()
    employer = store.get_agency("employers", employer_id)
    if employer is None:
        return {"detail": f"Unknown employer '{employer_id}'"}
    updated = store.update_agency(
        "employers",
        employer_id,
        commissionBalanceUsd=employer["commissionBalanceUsd"] - payload.usd,
    )
    append_audit(store, user.email or user.id, "b2b.payment", f"Commission settlement ${payload.usd} for employer {employer_id}")
    broadcast("employer_updated", {"employer": updated})
    return updated
