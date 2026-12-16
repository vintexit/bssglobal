"""Handoff queue — creation, department scoping, resolution & hand-back."""

from __future__ import annotations

from datetime import datetime

from app.core.security import Role


def test_list_is_department_scoped(client, auth_headers):
    officer = auth_headers(Role.work_permit_officer, "usr-003", "work_permit_b2b")
    tickets = client.get("/handoffs", headers=officer).json()
    assert [t["id"] for t in tickets] == ["tkt-001"]
    assert all(t["department"] == "work_permit_b2b" for t in tickets)

    manager = auth_headers(Role.senior_manager, "usr-002", "client_care")
    tickets = client.get("/handoffs", headers=manager).json()
    assert len(tickets) == 3  # view_all_handoffs → every department


def test_create_handoff_defaults_to_caller_department(client, auth_headers):
    consultant = auth_headers(Role.visa_consultant, "usr-004", "visa_ops")
    res = client.post(
        "/handoffs",
        json={"summary": "Client asked for expedited Schengen slot", "department": "", "escalated": True},
        headers=consultant,
    )
    assert res.status_code == 201, res.text
    ticket = res.json()
    assert ticket["department"] == "visa_ops"
    assert ticket["status"] == "open"
    assert ticket["escalated"] is True
    assert ticket["id"] in [t["id"] for t in client.get("/handoffs", headers=consultant).json()]


def test_resolve_hands_back_to_ai(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    res = client.post(
        "/handoffs/tkt-002/resolve",
        json={"note": "Priority slot booked for Jan 8"},
        headers=admin,
    )
    assert res.status_code == 200, res.text
    ticket = res.json()
    assert ticket["status"] == "resolved"
    assert ticket["notes"][-1].endswith("Priority slot booked for Jan 8")
    assert datetime.fromisoformat(ticket["updatedAt"]) >= datetime.fromisoformat(ticket["createdAt"])


def test_resolve_outside_department_denied(client, auth_headers):
    consultant = auth_headers(Role.visa_consultant, "usr-004", "visa_ops")
    res = client.post(
        "/handoffs/tkt-001/resolve",  # tkt-001 lives in work_permit_b2b
        json={"note": "not mine"},
        headers=consultant,
    )
    assert res.status_code == 403
    assert "outside your department" in res.json()["detail"]


def test_client_cannot_resolve(client, auth_headers):
    res = client.post(
        "/handoffs/tkt-002/resolve",
        json={"note": "let me through"},
        headers=auth_headers(Role.client, "cli-1"),
    )
    assert res.status_code == 403
    assert "resolve_handoff" in res.json()["detail"]


def test_get_ticket_is_department_scoped(client, auth_headers):
    consultant = auth_headers(Role.visa_consultant, "usr-004", "visa_ops")
    assert client.get("/handoffs/tkt-002", headers=consultant).status_code == 200
    assert client.get("/handoffs/tkt-001", headers=consultant).status_code == 403
    assert client.get("/handoffs/tkt-404", headers=consultant).status_code == 404
