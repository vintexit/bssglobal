"""
BSS Global — FastAPI Backend Orchestrator.

Demo mode runs out of the box on the in-memory store; configuring the
server-only secrets in `.env` (see `.env.example`) switches persistence
to Supabase and activates the live vendor integrations.
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.routers import (
    admin,
    applications,
    b2b,
    documents,
    evisa_bot,
    files,
    fx,
    handoffs,
    inbox,
    telephony,
    voice_swarm,
    webhooks,
)
from app.models.schemas import HealthResponse
from app.services.store import get_store


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description=(
            "Server orchestrator for the BSS Global ecosystem: visa/combo orders with "
            "Zero-Hassle Auto-Fulfillment, the AI voice swarm, department-scoped human "
            "handoffs, financial/admin intelligence and provider webhooks."
        ),
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(applications.router)
    app.include_router(voice_swarm.router)
    app.include_router(handoffs.router)
    app.include_router(admin.router)
    app.include_router(webhooks.router)
    app.include_router(documents.router)
    app.include_router(evisa_bot.router)
    app.include_router(b2b.router)
    app.include_router(files.router)
    app.include_router(inbox.router)
    app.include_router(telephony.router)
    app.include_router(fx.router)

    @app.get("/health", response_model=HealthResponse, tags=["meta"])
    def health() -> dict:
        s = get_settings()
        return {
            "status": "ok",
            "app": s.app_name,
            "environment": s.environment,
            "store": get_store().mode,
            "calls_stored": len(get_store().list_calls()),
            "integrations": {
                "supabase": s.integration_mode(s.supabase_url, s.supabase_service_role_key),
                "telephony_twilio": s.integration_mode(s.twilio_account_sid, s.twilio_auth_token),
                "telephony_telnyx": s.integration_mode(s.telnyx_api_key),
                "livekit": s.integration_mode(s.livekit_url, s.livekit_api_key, s.livekit_api_secret),
                "elevenlabs": s.integration_mode(s.elevenlabs_api_key),
                "deepgram": s.integration_mode(s.deepgram_api_key),
                "openai": s.integration_mode(s.openai_api_key),
                "anthropic": s.integration_mode(s.anthropic_api_key),
                "groq": s.integration_mode(s.groq_api_key),
                "voice_stack": (
                    "groq"
                    if s.groq_api_key
                    else "simulated"
                ),
                "amadeus": s.integration_mode(s.amadeus_client_id, s.amadeus_client_secret),
                "duffel": s.integration_mode(s.duffel_api_token),
                "allianz": s.integration_mode(s.allianz_api_key),
                "sslcommerz": s.integration_mode(s.sslcommerz_store_id, s.sslcommerz_store_password),
                "stripe": s.integration_mode(s.stripe_secret_key),
                "whatsapp": s.integration_mode(s.whatsapp_cloud_api_token, s.whatsapp_phone_number_id),
            },
        }

    @app.get("/", tags=["meta"])
    def root() -> dict:
        return {
            "name": settings.app_name,
            "docs": "/docs",
            "health": "/health",
            "routers": ["/applications", "/voice-swarm", "/handoffs", "/admin", "/webhooks", "/documents", "/evisa-bot", "/b2b", "/files", "/inbox"],
        }

    return app


app = create_app()
