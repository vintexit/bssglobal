"""Shared fixtures — fresh in-memory store + app client per test."""

from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, set_settings
from app.core.security import Role, create_access_token
from app.main import create_app
from app.services.store import InMemoryStore, set_store


@pytest.fixture()
def store() -> InMemoryStore:
    fresh = InMemoryStore()
    set_store(fresh)
    yield fresh
    set_store(None)


@pytest.fixture()
def settings() -> Settings:
    test_settings = Settings(environment="development", allow_anonymous=False, jwt_secret="test-secret")
    set_settings(test_settings)
    yield test_settings
    set_settings(None)


@pytest.fixture()
def client(store: InMemoryStore, settings: Settings) -> TestClient:
    return TestClient(create_app())


@pytest.fixture()
def auth_headers():
    def _make(role: Role, user_id: str = "usr-test", department: str | None = None) -> dict[str, str]:
        token = create_access_token(sub=user_id, role=role, department=department, email=f"{user_id}@test.local")
        return {"Authorization": f"Bearer {token}"}

    return _make
