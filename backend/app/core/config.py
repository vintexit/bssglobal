"""
Settings — every server-only secret is loaded here and nowhere else.

Security rule (mirrors .env.example): these values must NEVER get a
`VITE_` prefix and must never reach the client bundle. Client-safe
variables live in the frontend env only.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    # ── Core ────────────────────────────────────────────────────
    app_name: str = "BSS Global Orchestrator"
    environment: Literal["development", "staging", "production"] = "development"
    cors_origins: str = "https://bssglobal.vercel.app,http://localhost:5173,http://127.0.0.1:5173"

    # ── Auth (JWT issued by Supabase Auth or the local helper) ───
    jwt_secret: str = "dev-only-change-me"
    jwt_algorithm: str = "HS256"
    # Non-production convenience: unauthenticated requests fall back to
    # this role so guest client flows (place order, book office slot) can
    # wire live mode without a login UI. The fallback is the least-
    # privileged role on purpose — staff/admin endpoints stay 403 for
    # anonymous callers. In production anonymous access is rejected
    # outright (environment="production").
    allow_anonymous: bool = True
    demo_default_role: str = "client"

    # ── Supabase (persistence + realtime) ───────────────────────
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    # Supabase Auth audience for asymmetric (ES256/RS256) session tokens
    supabase_jwt_audience: str = "authenticated"

    # ── Telephony & voice swarm ─────────────────────────────────
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_phone_number: str = ""
    telnyx_api_key: str = ""
    livekit_url: str = ""
    livekit_api_key: str = ""
    livekit_api_secret: str = ""
    elevenlabs_api_key: str = ""
    elevenlabs_voice_id_founder: str = ""
    deepgram_api_key: str = ""

    # ── LLM brains ──────────────────────────────────────────────
    openai_api_key: str = ""
    anthropic_api_key: str = ""

    # ── Groq — the voice brain (Whisper STT + gpt-oss LLM + Orpheus TTS) ──
    # One key runs the whole conversation loop, so the swarm works without
    # LiveKit / Twilio / Deepgram / ElevenLabs.
    groq_api_key: str = ""
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_model: str = "openai/gpt-oss-120b"
    groq_stt_model: str = "whisper-large-v3-turbo"
    groq_tts_model: str = "canopylabs/orpheus-v1-english"
    groq_tts_voice: str = "troy"

    # Public origin Render serves, used to build TwiML + wss:// URLs for Twilio.
    public_base_url: str = "https://bssglobal.onrender.com"

    # ── Travel, B2B & insurance ─────────────────────────────────
    amadeus_client_id: str = ""
    amadeus_client_secret: str = ""
    duffel_api_token: str = ""
    allianz_api_key: str = ""

    # ── Payments ────────────────────────────────────────────────
    sslcommerz_store_id: str = ""
    sslcommerz_store_password: str = ""
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""

    # ── WhatsApp Cloud API ──────────────────────────────────────
    whatsapp_cloud_api_token: str = ""
    whatsapp_phone_number_id: str = ""
    whatsapp_verify_token: str = "bss-global-verify"

    # ── Integration mode introspection ──────────────────────────
    def integration_mode(self, *env_values: str) -> str:
        """'live' when every required credential is present, else 'simulated'."""
        return "live" if all(env_values) else "simulated"


_settings: Settings | None = None


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings


def set_settings(settings: Settings | None) -> None:
    """Test hook — swap or reset the singleton."""
    global _settings
    _settings = settings
    get_settings.cache_clear()
