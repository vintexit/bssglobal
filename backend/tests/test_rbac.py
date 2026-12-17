"""RBAC enforcement — role guards, department scoping and per-user overrides."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings, set_settings
from app.core.security import Role
from app.main import create_app


def test_anonymous_is_rejected_when_not_allowed(client):
    res = client.get("/admin/finance/revenue")
    assert res.status_code == 401

    res = client.get("/handoffs")
    assert res.status_code == 401


def test_client_role_denied_financials(client, auth_headers):
    res = client.get("/admin/finance/revenue", headers=auth_headers(Role.client, "cli-1"))
    assert res.status_code == 403
    assert "view_financials" in res.json()["detail"]


def test_client_role_denied_handoff_queue(client, auth_headers):
    res = client.get("/handoffs", headers=auth_headers(Role.client, "cli-1"))
    assert res.status_code == 403


def test_visa_consultant_sees_only_own_department(client, auth_headers):
    res = client.get("/handoffs", headers=auth_headers(Role.visa_consultant, "usr-004", "visa_ops"))
    assert res.status_code == 200
    tickets = res.json()
    assert len(tickets) == 1
    assert tickets[0]["id"] == "tkt-002"
    assert all(t["department"] == "visa_ops" for t in tickets)


def test_work_permit_officer_cannot_edit_ai_skills(client, auth_headers):
    headers = auth_headers(Role.work_permit_officer, "usr-003", "work_permit_b2b")
    res = client.patch("/voice-swarm/agents/agt-sara", json={"tone": "formal"}, headers=headers)
    assert res.status_code == 403
    assert "edit_ai_skills" in res.json()["detail"]


def test_work_permit_officer_can_listen_but_not_whisper(client, auth_headers):
    headers = auth_headers(Role.work_permit_officer, "usr-003", "work_permit_b2b")
    res = client.post("/voice-swarm/calls/call-001/listen", headers=headers)
    assert res.status_code == 200

    res = client.post(
        "/voice-swarm/calls/call-001/whisper", json={"text": "psst"}, headers=headers
    )
    assert res.status_code == 403
    assert "whisper_to_ai" in res.json()["detail"]


def test_senior_manager_can_view_financials_but_not_manage_access(client, auth_headers):
    headers = auth_headers(Role.senior_manager, "usr-002", "client_care")
    res = client.get("/admin/finance/revenue", headers=headers)
    assert res.status_code == 200

    res = client.post(
        "/admin/users/usr-004/permissions",
        json={"permission": "view_financials", "granted": True},
        headers=headers,
    )
    assert res.status_code == 403
    assert "manage_staff_access" in res.json()["detail"]


def test_super_admin_full_access(client, auth_headers):
    headers = auth_headers(Role.super_admin, "usr-001", "management")
    assert client.get("/admin/finance/revenue", headers=headers).status_code == 200
    assert client.get("/admin/users", headers=headers).status_code == 200
    res = client.post(
        "/admin/users/usr-004/permissions",
        json={"permission": "view_financials", "granted": True},
        headers=headers,
    )
    assert res.status_code == 200
    assert res.json()["overrides"] == {"view_financials": True}
    assert client.post("/admin/autopilot/kill", headers=headers).status_code == 200


def test_kill_switch_requires_super_admin(client, auth_headers):
    res = client.post("/admin/autopilot/kill", headers=auth_headers(Role.senior_manager, "usr-002"))
    assert res.status_code == 403


def test_permission_override_grants_and_revokes(client, auth_headers, store):
    admin = auth_headers(Role.super_admin, "usr-001")
    consultant = auth_headers(Role.visa_consultant, "usr-004", "visa_ops")

    # Baseline: denied.
    assert client.get("/admin/finance/revenue", headers=consultant).status_code == 403

    # Grant → allowed.
    res = client.post(
        "/admin/users/usr-004/permissions",
        json={"permission": "view_financials", "granted": True},
        headers=admin,
    )
    assert res.status_code == 200
    assert client.get("/admin/finance/revenue", headers=consultant).status_code == 200

    # Revoke → denied again.
    res = client.post(
        "/admin/users/usr-004/permissions",
        json={"permission": "view_financials", "granted": False},
        headers=admin,
    )
    assert res.status_code == 200
    assert res.json()["overrides"] == {"view_financials": False}
    assert client.get("/admin/finance/revenue", headers=consultant).status_code == 403


def test_unknown_permission_is_rejected(client, auth_headers):
    res = client.post(
        "/admin/users/usr-004/permissions",
        json={"permission": "delete_everything", "granted": True},
        headers=auth_headers(Role.super_admin, "usr-001"),
    )
    assert res.status_code == 422


def test_invalid_token_is_401(client):
    res = client.get("/handoffs", headers={"Authorization": "Bearer not-a-jwt"})
    assert res.status_code == 401


# ── Supabase claim source: app_metadata.role ONLY ──────────────────
# `user_metadata` is client-writable. A user who sets
# user_metadata.role = "super_admin" themselves must be denied; only
# app_metadata.role (service-role writable) grants staff access.

from jose import jwt as _jwt  # noqa: E402


def _custom_token(claims: dict) -> dict[str, str]:
    token = _jwt.encode(claims, "test-secret", algorithm="HS256")
    return {"Authorization": f"Bearer {token}"}


def test_spoofed_user_metadata_role_is_denied(client):
    token_claims = {
        "sub": "usr-attacker",
        "role": "authenticated",  # Supabase postgres-role claim — not a staff role
        "app_metadata": {},
        "user_metadata": {"role": "super_admin"},  # client-writable spoof
    }
    headers = _custom_token(token_claims)
    assert client.get("/admin/finance/revenue", headers=headers).status_code == 403
    assert client.get("/handoffs", headers=headers).status_code == 403
    assert client.get("/files", headers=headers).status_code == 403


def test_client_app_metadata_with_spoofed_user_metadata_denied(client):
    token_claims = {
        "sub": "usr-2",
        "role": "authenticated",
        "app_metadata": {"role": "client"},
        "user_metadata": {"role": "super_admin"},  # spoof ignored
    }
    res = client.get("/admin/finance/revenue", headers=_custom_token(token_claims))
    assert res.status_code == 403
    assert "view_financials" in res.json()["detail"]


def test_app_metadata_role_super_admin_grants_access(client):
    token_claims = {
        "sub": "usr-boss",
        "role": "authenticated",
        "app_metadata": {"role": "super_admin"},  # service-role provisioned
        "user_metadata": {},
    }
    assert client.get("/admin/finance/revenue", headers=_custom_token(token_claims)).status_code == 200


def test_app_metadata_takes_priority_over_top_level_claim(client):
    token_claims = {
        "sub": "usr-4",
        "role": "super_admin",  # stale/legacy claim must NOT win
        "app_metadata": {"role": "visa_consultant"},  # authoritative
        "user_metadata": {"role": "super_admin"},
    }
    res = client.get("/admin/finance/revenue", headers=_custom_token(token_claims))
    assert res.status_code == 403
    assert "view_financials" in res.json()["detail"]


def test_unknown_app_metadata_role_is_rejected_not_downgraded(client):
    token_claims = {
        "sub": "usr-5",
        "role": "super_admin",
        "app_metadata": {"role": "root"},  # invalid — must not fall through
        "user_metadata": {},
    }
    assert client.get("/admin/finance/revenue", headers=_custom_token(token_claims)).status_code == 403


def test_anonymous_fallback_is_client_role_never_super_admin(store):
    """Guest fallback must be least-privileged: orders yes, financials no."""
    set_settings(Settings(environment="development", allow_anonymous=True, jwt_secret="test-secret"))
    try:
        anon = TestClient(create_app())

        res = anon.get("/admin/finance/revenue")
        assert res.status_code == 403
        assert "view_financials" in res.json()["detail"]

        created = anon.post(
            "/applications/orders",
            json={
                "kind": "visa",
                "clientUserId": "cli-anon",
                "clientName": "Walk-in Guest",
                "applicant": {
                    "fullName": "Walk-in Guest",
                    "passportNumber": "BD9999999",
                    "nationalityIso2": "BD",
                    "dateOfBirth": "1992-02-02",
                    "passportExpiry": "2032-02-02",
                },
                "targetIso2": "AE",
                "category": "e_visa",
                "zeroHassle": False,
            },
        )
        assert created.status_code == 201, created.text

        denied = anon.post("/admin/master-brain/query", json={"query": "revenue"})
        assert denied.status_code == 403
    finally:
        set_settings(None)
