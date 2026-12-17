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
import base64
import hashlib
import hmac
import io
import logging
import os
import shutil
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
    pcm = _ulaw_to_pcm(mulaw)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()


def _wav_to_mulaw(data: bytes) -> bytes | None:
    """Decode a RIFF/WAV buffer to 8 kHz mono mu-law in pure Python.

    Render runs a native Python image with no ffmpeg, so the neural TTS path
    (Groq Orpheus, wav) must not depend on a system binary.
    """
    try:
        with wave.open(io.BytesIO(data)) as wav:
            channels = wav.getnchannels()
            width = wav.getsampwidth()
            rate = wav.getframerate()
            raw = wav.readframes(wav.getnframes())
    except Exception:
        return None
    if not raw or width not in (1, 2, 3, 4):
        return None

    # normalise to signed 16-bit samples
    if width == 1:
        samples = [(b - 128) << 8 for b in raw]
    elif width == 2:
        samples = [int.from_bytes(raw[i:i + 2], "little", signed=True) for i in range(0, len(raw) - 1, 2)]
    elif width == 3:
        samples = [
            int.from_bytes(raw[i:i + 3] + (b"\xff" if raw[i + 2] & 0x80 else b"\x00"), "little", signed=True)
            for i in range(0, len(raw) - 2, 3)
        ]
    else:
        samples = [int.from_bytes(raw[i + 2:i + 4], "little", signed=True) for i in range(0, len(raw) - 3, 4)]

    # down-mix to mono
    if channels > 1:
        mono = [
            sum(samples[i:i + channels]) // channels
            for i in range(0, len(samples) - channels + 1, channels)
        ]
    else:
        mono = samples
    if not mono:
        return None

    # resample to 8 kHz (linear interpolation)
    if rate and rate != MULAW_RATE:
        step = rate / MULAW_RATE
        out = []
        for i in range(int(len(mono) / step)):
            pos = i * step
            left = int(pos)
            frac = pos - left
            nxt = min(left + 1, len(mono) - 1)
            out.append(int(mono[left] * (1 - frac) + mono[nxt] * frac))
        mono = out

    pcm = b"".join(max(-32768, min(32767, s)).to_bytes(2, "little", signed=True) for s in mono)
    return _pcm_to_ulaw(pcm)


def _ffmpeg_binary() -> str:
    """ffmpeg from PATH, else the static binary shipped by imageio-ffmpeg.

    Render runs a native Python image with no system ffmpeg, and edge-tts only
    emits mp3, so a bundled binary keeps the fallback working there.
    """
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


def _ffmpeg_to_mulaw(data: bytes) -> bytes:
    """Any ffmpeg-readable audio -> raw 8 kHz mono mu-law."""
    proc = subprocess.run(
        [
            _ffmpeg_binary(), "-hide_banner", "-loglevel", "error",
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


_ULAW_BIAS = 0x84


def _ulaw_to_pcm(mulaw: bytes) -> bytes:
    """Decode 8-bit mu-law to little-endian 16-bit PCM (no audioop)."""
    out = bytearray(len(mulaw) * 2)
    for i, byte in enumerate(mulaw):
        u = ~byte & 0xFF
        sign = u & 0x80
        exponent = (u >> 4) & 0x07
        mantissa = u & 0x0F
        sample = ((mantissa << 3) + _ULAW_BIAS) << exponent
        sample -= _ULAW_BIAS
        if sign:
            sample = -sample
        out[i * 2] = sample & 0xFF
        out[i * 2 + 1] = (sample >> 8) & 0xFF
    return bytes(out)


def _pcm_to_ulaw(pcm: bytes) -> bytes:
    """Encode little-endian 16-bit PCM to mu-law (no audioop)."""
    out = bytearray(len(pcm) // 2)
    for i in range(len(out)):
        sample = int.from_bytes(pcm[i * 2:i * 2 + 2], "little", signed=True)
        sign = 0x80 if sample < 0 else 0x00
        if sample < 0:
            sample = -sample
        sample = min(sample, 32635) + _ULAW_BIAS
        exponent = 7
        mask = 0x4000
        while exponent > 0 and not (sample & mask):
            exponent -= 1
            mask >>= 1
        mantissa = (sample >> (exponent + 3)) & 0x0F
        out[i] = ~(sign | (exponent << 4) | mantissa) & 0xFF
    return bytes(out)


def rms(mulaw: bytes) -> int:
    """Rough loudness of a frame, for end-of-speech detection."""
    if not mulaw:
        return 0
    try:
        pcm = _ulaw_to_pcm(mulaw)
        total = 0
        count = len(pcm) // 2
        if not count:
            return 0
        for i in range(count):
            sample = int.from_bytes(pcm[i * 2:i * 2 + 2], "little", signed=True)
            total += sample * sample
        return int((total / count) ** 0.5)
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


def speak_mp3(text: str) -> bytes:
    """edge-tts audio as mp3, for clients that can play it directly."""
    return _edge_tts(text)


def speak_mulaw(text: str) -> bytes:
    """Speak text and return Twilio-ready mu-law. Empty bytes when no TTS."""
    if not text.strip():
        return b""
    audio = _groq_tts(text)  # Groq Orpheus -> wav, decodable without ffmpeg
    if audio:
        mulaw = _wav_to_mulaw(audio)
        if mulaw:
            return mulaw
        log.warning("tts: wav decode failed, falling through to ffmpeg")

    audio = _edge_tts(text)  # mp3 fallback
    if not audio:
        return b""
    try:
        return _ffmpeg_to_mulaw(audio)
    except Exception as exc:
        log.warning("tts transcode failed (no ffmpeg on this host?): %s", exc)
        return b""


# ── TwiML + call placement ─────────────────────────────────────


def twilio_signature_ok(url: str, form: dict, signature: str | None) -> bool:
    """Validate X-Twilio-Signature so only Twilio can write call history.

    Twilio signs HMAC-SHA1 over the URL followed by every POST field sorted by
    name. With no auth token configured (local dev) we cannot verify, so the
    caller decides whether to accept.
    """
    token = get_settings().twilio_auth_token
    if not token:
        return True
    if not signature:
        return False
    payload = url + "".join(f"{key}{form[key]}" for key in sorted(form))
    digest = hmac.new(token.encode(), payload.encode("utf-8"), hashlib.sha1).digest()
    return hmac.compare_digest(base64.b64encode(digest).decode(), signature)


def stream_twiml(agent_id: str, base_url: str) -> str:
    """TwiML that hands the call's audio to our WebSocket.

    No <Say> preamble: the agent greets in Bangla over the stream itself, so the
    caller hears one voice instead of a US-English robot followed by the agent.
    """
    ws = base_url.replace("https://", "wss://").replace("http://", "ws://").rstrip("/")
    root = base_url.rstrip("/")
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        "<Response>\n"
        "  <Start>"
        f'<Recording recordingStatusCallback="{root}/voice-swarm/twilio/recording"/>'
        "</Start>\n"
        f'  <Connect><Stream url="{ws}/voice-swarm/stream">'
        f'<Parameter name="agentId" value="{agent_id}"/></Stream></Connect>\n'
        "  <Hangup/>\n"
        "</Response>"
    )


def place_call(
    to_number: str,
    agent_id: str,
    base_url: str,
    purpose: str = "",
    call_id: str | None = None,
) -> dict:
    """Ring a verified number and bridge it to the agent."""
    s = get_settings()
    if not (s.twilio_account_sid and s.twilio_auth_token):
        return {"ok": False, "detail": "Twilio is not configured"}
    url = f"{TWILIO_API}/Accounts/{s.twilio_account_sid}/Calls.json"
    root = base_url.rstrip("/")
    data = {
        "To": to_number,
        "From": s.twilio_phone_number or "",
        "Url": f"{root}/voice-swarm/twiml?agentId={agent_id}",
        "MachineDetection": "Enable",
        "Timeout": 25,
        # Keep the call history complete: every call is recorded, and Twilio
        # reports the final status and the recording back to us.
        "Record": "true",
        "RecordingChannels": "dual",
        "RecordingStatusCallback": f"{root}/voice-swarm/twilio/recording",
        "StatusCallback": f"{root}/voice-swarm/twilio/status",
        "StatusCallbackEvent": "initiated ringing answered completed",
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
