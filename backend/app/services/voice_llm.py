"""
Groq-backed voice brain — STT, LLM and TTS behind one API key.

The swarm was designed around LiveKit + Twilio + Deepgram + ElevenLabs.
Groq serves the same three jobs on its own, so the voice agent can run
without any telephony vendor:

    speech  -> POST /openai/v1/audio/transcriptions  (whisper-large-v3-turbo)
    think   -> POST /openai/v1/chat/completions      (openai/gpt-oss-120b)
    speak   -> POST /openai/v1/audio/speech          (canopylabs/orpheus-*)

Every function degrades to a safe deterministic answer when the key is
missing, so a demo never breaks and /health keeps telling the truth.
"""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.core.config import get_settings

log = logging.getLogger(__name__)

# Groq fronts its API with Cloudflare; a browser-like UA keeps the WAF happy
# (a bare urllib/httpx UA gets error 1010).
_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)

_SYSTEM_RULES = """You are {name}, a {specialty} at BSS Global, a visa, travel
and B2B recruitment company in Dhaka, Bangladesh.

Hard rules:
- Say you are an AI assistant the first time you greet someone.
- Never promise that a visa will be granted, and never guarantee a timeline.
- Never quote a government fee, embassy fee or processing time you were not
  given. Say a consultant will confirm the exact figure.
- If the question is outside your specialty, offer to hand over to a human
  consultant.
- Answer in the caller's language: Bangla if they speak Bangla, otherwise
  English.
- Voice replies: at most three short sentences. No lists, no markdown.
"""

_FALLBACK = (
    "This is the BSS Global assistant. The live AI line is not connected yet, "
    "so a human consultant will pick this up. Please leave your name, the "
    "country and the service you need."
)


def _settings():
    return get_settings()


def is_live() -> bool:
    """True when a Groq key is configured for the LLM."""
    return bool(_settings().groq_api_key)


def _headers() -> dict[str, str]:
    s = _settings()
    return {
        "Authorization": f"Bearer {s.groq_api_key}",
        "User-Agent": _UA,
        "Accept": "application/json",
    }


def _base() -> str:
    return _settings().groq_base_url.rstrip("/")


def persona(agent: dict[str, Any] | None) -> tuple[str, str]:
    """Name and specialty for the system prompt, from the stored agent row."""
    if not agent:
        return "SARA", "visa and travel consultant"
    name = str(agent.get("codename") or "SARA")
    specialty = str(agent.get("specialty") or "visa and travel consultant")
    return name, specialty


def chat(
    agent: dict[str, Any] | None,
    message: str,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """One conversational turn. Returns {reply, provider, model}."""
    s = _settings()
    if not s.groq_api_key:
        return {"reply": _FALLBACK, "provider": "simulated", "model": None}

    name, specialty = persona(agent)
    messages: list[dict[str, str]] = [
        {"role": "system", "content": _SYSTEM_RULES.format(name=name, specialty=specialty)}
    ]
    for turn in (history or [])[-8:]:
        role = str(turn.get("role") or "user")
        content = str(turn.get("content") or "").strip()
        if content and role in {"user", "assistant"}:
            messages.append({"role": role, "content": content[:2000]})
    messages.append({"role": "user", "content": message[:2000]})

    payload = {
        "model": s.groq_model,
        "messages": messages,
        "temperature": 0.4,
        "max_tokens": 220,
    }
    try:
        with httpx.Client(timeout=20.0) as client:
            res = client.post(f"{_base()}/chat/completions", json=payload, headers=_headers())
            res.raise_for_status()
            data = res.json()
        reply = str(data["choices"][0]["message"]["content"]).strip()
        return {"reply": reply or _FALLBACK, "provider": "groq", "model": s.groq_model}
    except Exception as exc:  # network, quota, model access
        log.warning("groq chat failed: %s", exc)
        return {"reply": _FALLBACK, "provider": "simulated", "model": None}


def transcribe(data: bytes, filename: str = "audio.webm", content_type: str = "audio/webm") -> str:
    """Speech to text with Whisper. Returns '' when unavailable."""
    s = _settings()
    if not s.groq_api_key or not data:
        return ""
    try:
        with httpx.Client(timeout=60.0) as client:
            res = client.post(
                f"{_base()}/audio/transcriptions",
                headers={"Authorization": f"Bearer {s.groq_api_key}", "User-Agent": _UA},
                data={"model": s.groq_stt_model, "response_format": "json"},
                files={"file": (filename, data, content_type)},
            )
            res.raise_for_status()
            return str(res.json().get("text") or "").strip()
    except Exception as exc:
        log.warning("groq stt failed: %s", exc)
        return ""


def synthesize(text: str) -> tuple[bytes, str] | None:
    """Text to speech. Returns (audio, mime) or None when unavailable.

    Orpheus needs a one-time terms acceptance in the Groq console; until then
    the frontend falls back to the browser voice, so this stays optional.
    """
    s = _settings()
    if not s.groq_api_key or not text.strip():
        return None
    payload = {
        "model": s.groq_tts_model,
        "input": text[:1200],
        "voice": s.groq_tts_voice,
        "response_format": "wav",
    }
    try:
        with httpx.Client(timeout=40.0) as client:
            res = client.post(
                f"{_base()}/audio/speech",
                json=payload,
                headers={**_headers(), "Content-Type": "application/json"},
            )
            res.raise_for_status()
            return res.content, "audio/wav"
    except Exception as exc:
        log.info("groq tts unavailable: %s", exc)
        return None
