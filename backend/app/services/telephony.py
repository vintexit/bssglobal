"""
Telephony bridge — Twilio Media Streams <-> the Groq voice brain.

The call centre needs three things the browser never does: a phone number, a
real-time audio transport, and speech that comes back down the line. Twilio
supplies the number and the transport (bidirectional Media Streams over
WebSocket); Groq supplies hearing (Whisper) and thinking (gpt-oss); speech out
uses Groq Orpheus when its terms are accepted and falls back to edge-tts,
which speaks Bangla today.

Twilio streams 8 kHz mono mu-law. Everything here converts to and from that.
"""

from __future__ import annotations

import asyncio
import audioop
import base64
import io
import logging
import os
import subprocess
import wave

import httpx

from app.core.config import get_settings

log = logging.getLogger(__name__)

TWILIO_API = "https://api.twilio.com/2010-04-01"
MULAW_RATE = 8000
FRAME_BYTES = 160  # 20 ms of 8 kHz mu-law — one Twilio media frame


# ── audio conversion ────────────────────────────────────────────


def mulaw_to_wav(mulaw: bytes, rate: int = MULAW_RATE) -> bytes:
    """Twilio mu-law -> PCM wav, the shape Whisper wants."""
    pcm = audioop.ulaw2lin(mulaw, 2)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()


def _ffmpeg_to_mulaw(data: bytes) -> bytes:
    """Any ffmpeg-readable audio -> raw 8 kHz mono mu-law."""
    proc = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error",
            "-i", "pipe:0", "-f", "mulaw", "-ar", str(MULAW_RATE),
            "-ac", "1", "pipe:1",
        ],
        input=data,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=60,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {proc.stderr.decode('utf8', 'ignore')[:200]}")
    return proc.stdout


def frames(mulaw: bytes) -> list[str]:
    """Split mu-law into base64 Twilio media payloads."""
    out = []
    for i in range(0, len(mulaw), FRAME_BYTES):
        out.append(base64.b64encode(mulaw[i : i + FRAME_BYTES]).decode())
    return out


def rms(mulaw: bytes) -> int:
    """Rough loudness of a frame, for end-of-speech detection."""
    if not mulaw:
        return 0
    try:
        return audioop.rms(audioop.ulaw2lin(mulaw, 2), 2)
    except Exception:
        return 0


# ── text to speech ─────────────────────────────────────────────


def _groq_tts(text: str) -> bytes | None:
    """Groq Orpheus. Returns None while the model terms are unaccepted."""
    s = get_settings()
    if not s.groq_api_key:
        return None
    try:
        res = httpx.post(
            f"{s.groq_base_url}/audio/speech",
            headers={
                "Authorization": f"Bearer {s.groq_api_key}",
                "User-Agent": "bssglobal-orchestrator/1.0",
                "Content-Type": "application/json",
            },
            json={
                "model": s.groq_tts_model,
                "input": text,
                "voice": s.groq_tts_voice,
                "response_format": "wav",
            },
            timeout=45.0,
        )
        if res.status_code == 200 and len(res.content) > 1000:
            return res.content
        log.info("groq tts unavailable (%s): %s", res.status_code, res.text[:120])
    except Exception as exc:  # network, timeout, bad key
        log.info("groq tts error: %s", exc)
    return None


def _edge_tts(text: str) -> bytes | None:
    """Free fallback that actually speaks Bangla (bn-BD)."""
    try:
        import edge_tts
    except Exception:
        return None

    voice = os.environ.get("EDGE_TTS_VOICE", "bn-BD-NabanitaNeural")

    async def _run() -> bytes:
        out = bytearray()
        async for chunk in edge_tts.Communicate(text, voice).stream():
            if chunk["type"] == "audio":
                out += chunk["data"]
        return bytes(out)

    try:
        data = asyncio.run(_run())
        return data if len(data) > 1000 else None
    except Exception as exc:
        log.warning("edge-tts failed: %s", exc)
        return None


def speak_mulaw(text: str) -> bytes:
    """Speak text and return Twilio-ready mu-law. Empty bytes when no TTS."""
    if not text.strip():
        return b""
    audio = _groq_tts(text)
    if audio is None:
        audio = _edge_tts(text)
    if not audio:
        return b""
    try:
        return _ffmpeg_to_mulaw(audio)
    except Exception as exc:
        log.warning("tts transcode failed: %s", exc)
        return b""


# ── TwiML + call placement ─────────────────────────────────────


def stream_twiml(agent_id: str, base_url: str) -> str:
    """TwiML that hands the call's audio to our WebSocket."""
    ws = base_url.replace("https://", "wss://").replace("http://", "ws://").rstrip("/")
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        "<Response>\n"
        "  <Say voice=\"Polly.Joanna\">Connecting you to the BSS Global assistant.</Say>\n"
        f'  <Connect><Stream url="{ws}/voice-swarm/stream">'
        f'<Parameter name="agentId" value="{agent_id}"/></Stream></Connect>\n'
        "  <Pause length=\"60\"/>\n"
        "</Response>"
    )


def place_call(to_number: str, agent_id: str, base_url: str) -> dict:
    """Ring a verified number and bridge it to the agent."""
    s = get_settings()
    if not (s.twilio_account_sid and s.twilio_auth_token):
        return {"ok": False, "detail": "Twilio is not configured"}
    url = f"{TWILIO_API}/Accounts/{s.twilio_account_sid}/Calls.json"
    data = {
        "To": to_number,
        "From": s.twilio_phone_number or "",
        "Url": f"{base_url.rstrip('/')}/voice-swarm/twiml?agentId={agent_id}",
        "MachineDetection": "Enable",
        "Timeout": 25,
    }
    try:
        res = httpx.post(
            url,
            data=data,
            auth=(s.twilio_account_sid, s.twilio_auth_token),
            timeout=30.0,
        )
    except Exception as exc:
        return {"ok": False, "detail": f"Twilio unreachable: {exc}"}
    if res.status_code >= 400:
        return {"ok": False, "status": res.status_code, "detail": res.text[:300]}
    body = res.json()
    return {"ok": True, "sid": body.get("sid"), "status": body.get("status"), "to": body.get("to")}
