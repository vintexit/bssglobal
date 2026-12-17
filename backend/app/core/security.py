"""
JWT verification + Role-Based Access Control (RBAC) guards.

Roles (per spec): super_admin · senior_manager · work_permit_officer ·
visa_consultant · client. Guards are FastAPI dependencies built by
`require_permission(...)`, mirroring the frontend ROLE_PERMISSIONS map
and the Postgres RLS policies in supabase/migrations/001.

SECURITY — role claim source: staff roles are read from `app_metadata.role`
(server / service-role writable) on Supabase-issued tokens, or from the
signed top-level `role` claim on locally minted tokens (HS256 with the
server-only JWT_SECRET). `user_metadata` is client-writable and is NEVER
consulted for authorization.
"""

from __future__ import annotations

import time
from enum import Enum
from typing import Callable

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.core.config import get_settings

_bearer = HTTPBearer(auto_error=False)


class Role(str, Enum):
    super_admin = "super_admin"
    senior_manager = "senior_manager"
    work_permit_officer = "work_permit_officer"
    visa_consultant = "visa_consultant"
    client = "client"


class Permission(str, Enum):
    create_order = "create_order"
    book_office_slot = "book_office_slot"
    resolve_handoff = "resolve_handoff"
    view_department_handoffs = "view_department_handoffs"
    view_all_handoffs = "view_all_handoffs"
    listen_live = "listen_live"
    whisper_to_ai = "whisper_to_ai"
    warm_transfer = "warm_transfer"
    edit_ai_skills = "edit_ai_skills"
    sync_visa_laws = "sync_visa_laws"
    view_financials = "view_financials"
    view_staff_activity = "view_staff_activity"
    manage_staff_access = "manage_staff_access"
    view_api_gateway = "view_api_gateway"
    manage_b2b = "manage_b2b"
    manage_files = "manage_files"
    run_evisa_bot = "run_evisa_bot"


_STAFF: frozenset[Permission] = frozenset(
    {
        Permission.create_order,
        Permission.book_office_slot,
        Permission.resolve_handoff,
        Permission.view_department_handoffs,
        Permission.listen_live,
        Permission.manage_b2b,
        Permission.manage_files,
    }
)

_MANAGERS: frozenset[Permission] = _STAFF | frozenset(
    {
        Permission.view_financials,
        Permission.view_staff_activity,
        Permission.view_all_handoffs,
        Permission.edit_ai_skills,
        Permission.sync_visa_laws,
        Permission.whisper_to_ai,
        Permission.warm_transfer,
        Permission.run_evisa_bot,
    }
)

ROLE_PERMISSIONS: dict[Role, frozenset[Permission]] = {
    Role.super_admin: _MANAGERS | frozenset({Permission.manage_staff_access, Permission.view_api_gateway}),
    Role.senior_manager: _MANAGERS,
    Role.work_permit_officer: _STAFF,
    Role.visa_consultant: _STAFF,
    Role.client: frozenset({Permission.create_order, Permission.book_office_slot}),
}

DEFAULT_DEPARTMENT: dict[Role, str] = {
    Role.super_admin: "management",
    Role.senior_manager: "client_care",
    Role.work_permit_officer: "work_permit_b2b",
    Role.visa_consultant: "visa_ops",
    Role.client: "external",
}


class CurrentUser:
    def __init__(self, user_id: str, role: Role, department: str, email: str = "") -> None:
        self.id = user_id
        self.role = role
        self.department = department
        self.email = email

    def base_permissions(self) -> set[Permission]:
        return set(ROLE_PERMISSIONS[self.role])

    def has_permission(self, action: Permission) -> bool:
        perms = self.base_permissions()
        # Live per-user overrides (granted/revoked via the admin role matrix).
        from app.services.store import get_store  # local import avoids a cycle

        overrides = get_store().get_permission_overrides(self.id)
        granted = overrides.get(action.value)
        if granted is True:
            perms.add(action)
        elif granted is False:
            perms.discard(action)
        return action in perms

    def to_dict(self) -> dict:
        return {"id": self.id, "role": self.role.value, "department": self.department, "email": self.email}


def create_access_token(
    *,
    sub: str,
    role: Role,
    department: str | None = None,
    email: str = "",
) -> str:
    """Mint an HS256 access token (used by tests and any local auth shim)."""
    settings = get_settings()
    payload = {
        "sub": sub,
        "role": role.value,
        "department": department or DEFAULT_DEPARTMENT[role],
        "email": email,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


_JWKS_TTL_SECONDS = 3600.0
_JWKS_CACHE: dict[str, tuple[float, dict]] = {}


def _supabase_jwks(supabase_url: str) -> dict:
    """Fetch (and cache) the project's public signing keys.

    Supabase Auth signs sessions with asymmetric keys and publishes them at
    ``/auth/v1/.well-known/jwks.json``. The shared HS256 secret never matches
    those tokens, so they must be verified against the published keys.
    """
    base = supabase_url.rstrip("/")
    cached = _JWKS_CACHE.get(base)
    if cached and (time.monotonic() - cached[0]) < _JWKS_TTL_SECONDS:
        return cached[1]
    url = f"{base}/auth/v1/.well-known/jwks.json"
    try:
        with httpx.Client(timeout=5.0) as client:
            res = client.get(url)
            res.raise_for_status()
            jwks = res.json()
    except Exception as exc:  # network, timeout, bad payload
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth signing keys unavailable",
        ) from exc
    _JWKS_CACHE[base] = (time.monotonic(), jwks)
    return jwks


def decode_token(token: str) -> dict:
    """Verify a bearer token from either issuer.

    * locally minted tokens  -> HS256 with the server-only ``JWT_SECRET``
    * Supabase Auth sessions -> ES256/RS256 verified against the project JWKS
      (``aud`` = authenticated, ``iss`` = <project>/auth/v1)
    """
    settings = get_settings()
    try:
        header = jwt.get_unverified_header(token)
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {exc}"
        ) from exc

    alg = str(header.get("alg") or "")

    if alg == settings.jwt_algorithm:
        try:
            return jwt.decode(token, settings.jwt_secret, algorithms=[alg])
        except JWTError as exc:  # expired, malformed, bad signature
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {exc}"
            ) from exc

    if alg in ("ES256", "RS256") and settings.supabase_url:
        base = settings.supabase_url.rstrip("/")
        jwks = _supabase_jwks(base)
        try:
            return jwt.decode(
                token,
                jwks,
                algorithms=[alg],
                audience=settings.supabase_jwt_audience,
                issuer=f"{base}/auth/v1",
            )
        except JWTError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {exc}"
            ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=f"Invalid token: unsupported algorithm '{alg}'",
    )


def resolve_role(claims: dict) -> Role:
    """Resolve the caller's staff role from verified token claims.

    Priority:
      1. ``app_metadata.role`` — Supabase-issued tokens; writable only by
         the service role / admin tooling. If present it is authoritative:
         an unknown value is rejected, never silently downgraded.
      2. Top-level ``role`` — locally minted tokens (create_access_token);
         trusted because only the server holds the HS256 signing secret.

    ``user_metadata`` is client-writable and is NEVER read here: a token
    carrying ``user_metadata.role = "super_admin"`` with no server-side
    role claim is denied.
    """
    app_meta = claims.get("app_metadata")
    if isinstance(app_meta, dict) and "role" in app_meta:
        raw = app_meta.get("role")
        try:
            return Role(raw if isinstance(raw, str) else "")
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Unknown role in token (app_metadata.role)",
            ) from exc
    try:
        return Role(str(claims.get("role", "")))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unknown role in token") from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> CurrentUser:
    settings = get_settings()
    if credentials is None or not credentials.credentials:
        if settings.allow_anonymous and settings.environment != "production":
            return CurrentUser(
                user_id="usr-anonymous",
                role=Role(settings.demo_default_role),
                department=DEFAULT_DEPARTMENT[Role(settings.demo_default_role)],
                email="anonymous@bssglobal.demo",
            )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")

    claims = decode_token(credentials.credentials)
    role = resolve_role(claims)
    return CurrentUser(
        user_id=str(claims.get("sub", "usr-unknown")),
        role=role,
        department=str(claims.get("department") or DEFAULT_DEPARTMENT[role]),
        email=str(claims.get("email", "")),
    )


def require_permission(action: Permission) -> Callable[..., CurrentUser]:
    """FastAPI dependency factory enforcing one RBAC permission."""

    def checker(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not user.has_permission(action):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"RBAC denied: role '{user.role.value}' lacks permission '{action.value}'",
            )
        return user

    return checker


def require_roles(*roles: Role) -> Callable[..., CurrentUser]:
    """FastAPI dependency factory restricting to explicit roles."""

    allowed = set(roles)

    def checker(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"RBAC denied: role '{user.role.value}' not in {[r.value for r in allowed]}",
            )
        return user

    return checker
