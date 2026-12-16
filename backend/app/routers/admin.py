"""
Admin router — financial aggregator, staff attendance & activity radar,
Master Brain voice Q&A, Founder Voice-Clone Autopilot (toggle + global
kill-switch) and per-user permission overrides.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import get_settings
from app.core.security import (
    ROLE_PERMISSIONS,
    Permission,
    Role,
    CurrentUser,
    get_current_user,
    require_permission,
    require_roles,
)
from app.models.schemas import (
    AutopilotState,
    AutopilotToggle,
    MasterBrainRequest,
    MasterBrainResponse,
    PermissionOverrideRequest,
    RevenueSnapshot,
    UserPermissionsResponse,
)
from app.services.events import broadcast
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/admin", tags=["admin"])

MASTER_BRAIN_SPOKEN = (
    "Gross revenue is {gross}, operating costs {costs}, net profit {net} — margin {margin}. "
    "The swarm is handling enquiries at about one point one seconds of latency."
)


# ── Financial aggregator ───────────────────────────────────────


@router.get("/finance/revenue", response_model=RevenueSnapshot)
def revenue_snapshot(
    period: str = "today",
    user: CurrentUser = Depends(require_permission(Permission.view_financials)),
) -> dict:
    if period not in ("today", "week", "month"):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="period must be today|week|month")
    return get_store().revenue_snapshot(period)


# ── Staff attendance & activity radar ──────────────────────────


@router.get("/staff/attendance")
def staff_attendance(user: CurrentUser = Depends(require_permission(Permission.view_staff_activity))) -> list[dict]:
    return get_store().list_attendance()


@router.get("/staff/activity-radar")
def activity_radar(user: CurrentUser = Depends(require_permission(Permission.view_staff_activity))) -> dict:
    rows = get_store().list_attendance()
    present = sum(1 for r in rows if r["status"] in ("present", "late"))
    return {
        "present": present,
        "total": len(rows),
        "withClientNow": sum(1 for r in rows if r["withClientNow"]),
        "activeFiles": sum(r["activeFileCount"] for r in rows),
        "records": rows,
    }


# ── Master Brain (voice Q&A) ───────────────────────────────────


@router.post("/master-brain/query", response_model=MasterBrainResponse)
def master_brain_query(
    payload: MasterBrainRequest,
    user: CurrentUser = Depends(require_permission(Permission.view_financials)),
) -> dict:
    snapshot = get_store().revenue_snapshot("today")
    spoken = MASTER_BRAIN_SPOKEN.format(
        gross=f"${snapshot['grossRevenueUsd']:,.0f}",
        costs=f"${snapshot['operatingCostsUsd']:,.0f}",
        net=f"${snapshot['netProfitUsd']:,.0f}",
        margin=f"{snapshot['margin'] * 100:.1f}%",
    )
    return {
        "question": payload.question,
        "spoken": spoken,
        "metrics": [
            {"label": "Gross revenue (today)", "value": f"${snapshot['grossRevenueUsd']:,.0f}"},
            {"label": "Operating costs", "value": f"${snapshot['operatingCostsUsd']:,.0f}"},
            {"label": "Net profit", "value": f"${snapshot['netProfitUsd']:,.0f}"},
            {"label": "Net margin", "value": f"{snapshot['margin'] * 100:.1f}%"},
        ],
    }


# ── Founder Voice-Clone Autopilot ──────────────────────────────


@router.get("/autopilot", response_model=AutopilotState)
def autopilot_state(user: CurrentUser = Depends(require_permission(Permission.view_financials))) -> dict:
    return get_store().autopilot_state()


@router.post("/autopilot/toggle", response_model=AutopilotState)
def autopilot_toggle(
    payload: AutopilotToggle,
    user: CurrentUser = Depends(require_permission(Permission.edit_ai_skills)),
) -> dict:
    store = get_store()
    try:
        state = store.set_autopilot_enabled(payload.enabled)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail=str(exc)) from exc
    broadcast("autopilot_toggled", {"enabled": state["enabled"]})
    return state


@router.post("/autopilot/kill", response_model=AutopilotState)
def autopilot_kill(user: CurrentUser = Depends(require_roles(Role.super_admin))) -> dict:
    """Global kill-switch — immediately halts every Founder-Twin outbound action."""
    state = get_store().kill_autopilot()
    broadcast("autopilot_killed", {"killed": True})
    return state


@router.post("/autopilot/unkill", response_model=AutopilotState)
def autopilot_unkill(user: CurrentUser = Depends(require_roles(Role.super_admin))) -> dict:
    return get_store().unkill_autopilot()


# ── Per-user permission overrides (role matrix) ────────────────


@router.get("/users")
def list_users(user: CurrentUser = Depends(require_permission(Permission.manage_staff_access))) -> list[dict]:
    return get_store().list_users()


@router.get("/role-matrix")
def role_matrix(user: CurrentUser = Depends(require_permission(Permission.manage_staff_access))) -> dict:
    return {
        role.value: sorted(p.value for p in perms) for role, perms in ROLE_PERMISSIONS.items()
    }


@router.get("/users/{user_id}/permissions", response_model=UserPermissionsResponse)
def get_user_permissions(
    user_id: str,
    user: CurrentUser = Depends(require_permission(Permission.manage_staff_access)),
) -> dict:
    store = get_store()
    record = next((u for u in store.list_users() if u["id"] == user_id), None)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown user '{user_id}'")
    role = Role(record["role"])
    return {
        "userId": user_id,
        "role": record["role"],
        "permissions": sorted(p.value for p in ROLE_PERMISSIONS[role]),
        "overrides": store.get_permission_overrides(user_id),
    }


@router.post("/users/{user_id}/permissions", response_model=UserPermissionsResponse)
def set_user_permission(
    user_id: str,
    payload: PermissionOverrideRequest,
    user: CurrentUser = Depends(require_permission(Permission.manage_staff_access)),
) -> dict:
    store = get_store()
    record = next((u for u in store.list_users() if u["id"] == user_id), None)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown user '{user_id}'")
    try:
        Permission(payload.permission)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"Unknown permission '{payload.permission}'") from exc
    overrides = store.set_permission_override(user_id, payload.permission, payload.granted)
    broadcast("permissions_updated", {"userId": user_id, "overrides": overrides})
    role = Role(record["role"])
    return {
        "userId": user_id,
        "role": record["role"],
        "permissions": sorted(p.value for p in ROLE_PERMISSIONS[role]),
        "overrides": overrides,
    }
