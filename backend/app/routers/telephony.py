"""
Real phone calls for the voice swarm.

Twilio dials the number, hands the audio to /voice-swarm/stream over a
WebSocket, and this loop turns each spoken turn into Whisper -> gpt-oss ->
speech back down the line. End-of-turn is detected by silence, so the caller
never has to press anything.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import time

from fastapi import APIRouter, Depends, HTTPException, Request, WebSocket, WebSocketDisconnect, status
from fastapi.responses import Response

from app.core.config import get_settings
from app.core.security import CurrentUser, Permission, require_permission
from app.services import telephony, voice_llm
from app.services.events import broadcast
from app.services.store import get_store, now_iso

log = logging.getLogger(__name__)

router = APIRouter(prefix="/voice-swarm", tags=["telephony"])

SILENCE_LIMIT = 8000  # bytes of mu-law (~1.0 s) that close a turn
MAX_TURN_BYTES = 72000  # hard stop (~9 s) so a noisy line cannot grow forever
SPEECH_RMS = 450  # above this the frame counts as speech


def _agent(agent_id: str) -> dict | None:
    return get_store().get_agent(agent_id)


@router.get("/twiml")
def twiml(agentId: str = "agt-sara", request: Request = None) -> Response:  # noqa: N803
    """TwiML Twilio fetches when the call connects."""
    base = get_settings().public_base_url or str(request.base_url).rstrip("/")
    return Response(content=telephony.stream_twiml(agentId, base), media_type="application/xml")


@router.post("/call-out")
def call_out(
    payload: dict,
    user: CurrentUser = Depends(require_permission(Permission.listen_live)),
) -> dict:
    """Place an outbound AI call. Trial accounts may only dial verified numbers."""
    to = str(payload.get("to") or "").strip()
    if not to.startswith("+"):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="'to' must be E.164, e.g. +8801XXXXXXXXX")
    agent_id = str(payload.get("agentId") or "agt-sara")
    purpose = str(payload.get("purpose") or "").strip()
    base = get_settings().public_base_url
    result = telephony.place_call(to, agent_id, base, purpose=purpose)
    if not result.get("ok"):
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=result.get("detail", "call failed"))

    # Every dialled call gets a history row straight away, so the call sheet
    # never depends on a webhook arriving.
    store = get_store()
    agent = _agent(agent_id) or {}
    store.upsert_call({
        "id": result.get("sid") or f"call-{int(time.time() * 1000)}",
        "agentId": agent_id,
        "agentName": agent.get("name") or agent_id,
        "direction": "outbound",
        "purpose": purpose or "AI outreach call",
        "callerName": str(payload.get("name") or "").strip() or None,
        "callerPhone": to,
        "fromNumber": get_settings().twilio_phone_number or None,
        "toNumber": to,
        "topic": purpose or "Outbound call",
        "status": str(result.get("status") or "queued"),
        "startedAt": now_iso(),
        "durationSeconds": 0,
        "transcript": [],
        "createdBy": user.id,
    })
    broadcast("call_updated", {"call": store.get_call(result.get("sid") or "")})
    return result


def _require_twilio(request: Request, form: dict) -> None:
    """Reject anything that is not a signed Twilio webhook."""
    base = get_settings().public_base_url.rstrip("/")
    seen = str(request.url)
    # Twilio signs the exact URL it dialled. Behind Render's proxy the scheme
    # can look like http even though Twilio used https, so accept any of the
    # equivalent public URLs rather than dropping real callbacks.
    candidates = {seen, seen.replace("http://", "https://")}
    if base:
        candidates.add(f"{base}{request.url.path}")
    signature = request.headers.get("X-Twilio-Signature")
    if not any(telephony.twilio_signature_ok(url, form, signature) for url in candidates):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="invalid Twilio signature")


@router.post("/twilio/status")
async def twilio_status(request: Request) -> dict:
    """Twilio tells us how the call ended: status, duration, timestamps."""
    form = dict(await request.form())
    _require_twilio(request, form)
    call_id = form.get("CallSid") or ""
    if not call_id:
        return {"ok": False, "detail": "missing CallSid"}
    store = get_store()
    existing = store.get_call(call_id) or {
        "id": call_id,
        "agentId": "agt-sara",
        "agentName": "Sara",
        "direction": "inbound" if (form.get("Direction") or "").startswith("inbound") else "outbound",
        "callerPhone": form.get("From"),
        "toNumber": form.get("To"),
        "topic": "Phone call",
        "startedAt": now_iso(),
        "transcript": [],
    }
    status = str(form.get("CallStatus") or existing.get("status") or "unknown")
    duration = int(float(form.get("CallDuration") or existing.get("durationSeconds") or 0))
    patch: dict = {"status": status, "durationSeconds": duration}
    if status in ("completed", "busy", "failed", "no-answer", "canceled"):
        patch["endedAt"] = now_iso()
    if not existing.get("direction"):
        patch["direction"] = "inbound" if (form.get("Direction") or "").startswith("inbound") else "outbound"
    stored = store.upsert_call(existing | patch)
    broadcast("call_updated", {"call": stored})
    return {"ok": True, "call": stored}


@router.post("/twilio/recording")
async def twilio_recording(request: Request) -> dict:
    """Store the recording URL so every call in the history is playable."""
    form = dict(await request.form())
    _require_twilio(request, form)
    call_id = form.get("CallSid") or ""
    url = form.get("RecordingUrl") or ""
    if not call_id or not url:
        return {"ok": False, "detail": "missing CallSid or RecordingUrl"}
    store = get_store()
    existing = store.get_call(call_id) or {"id": call_id, "transcript": [], "startedAt": now_iso()}
    stored = store.upsert_call(existing | {
        # Twilio serves the audio at <url>.mp3; the JSON form has no extension.
        "recordingUrl": f"{url}.mp3",
        "recordingDurationSeconds": int(float(form.get("RecordingDuration") or 0)),
        "recordingChannels": form.get("RecordingChannels") or "dual",
    })
    broadcast("call_updated", {"call": stored})
    return {"ok": True, "call": stored}


GREETING = (
    "আসসালামু আলাইকুম। আমি {name}, বিএসএস গ্লোবাল থেকে বলছি। "
    "ভিসা, ওয়ার্ক পারমিট বা ট্রাভেল নিয়ে কীভাবে সাহায্য করতে পারি, বলুন।"
)


async def _play(ws: WebSocket, stream_sid: str, speech: bytes, interrupt: asyncio.Event) -> None:
    """Stream mu-law to the caller in real time, stopping on barge-in."""
    for payload in telephony.frames(speech):
        if interrupt.is_set():
            log.info("caller interrupted the agent")
            return
        await ws.send_text(json.dumps({
            "event": "media",
            "streamSid": stream_sid,
            "media": {"payload": payload},
        }))
        await asyncio.sleep(0.02)  # 20 ms per frame = real time
    await ws.send_text(json.dumps({
        "event": "mark",
        "streamSid": stream_sid,
        "mark": {"name": "turn"},
    }))


def _open_call(call_sid: str, agent_id: str, agent_name: str, direction: str) -> dict:
    """Make sure the history row exists the moment the audio bridge starts."""
    store = get_store()
    existing = store.get_call(call_sid)
    if existing:
        return existing
    return store.upsert_call({
        "id": call_sid,
        "agentId": agent_id,
        "agentName": agent_name,
        "direction": direction,
        "purpose": "Inbound enquiry" if direction == "inbound" else "Outbound call",
        "topic": "Inbound enquiry" if direction == "inbound" else "Outbound call",
        "status": "in-progress",
        "startedAt": now_iso(),
        "durationSeconds": 0,
        "transcript": [],
    })


GENERIC_PURPOSE = {"", "Inbound enquiry", "Outbound call"}


def _close_call(
    call_sid: str,
    duration: int,
    transcript: list[dict],
    outcome: str,
    purpose: str | None = None,
) -> None:
    store = get_store()
    existing = store.get_call(call_sid) or {"id": call_sid}
    patch = {
        "status": "completed",
        "endedAt": now_iso(),
        "durationSeconds": duration,
        "transcript": transcript,
        "outcome": outcome,
    }
    # Keep the reason for the call: an explicit purpose wins, otherwise the
    # caller's own first sentence explains why they rang.
    if purpose and existing.get("purpose") in GENERIC_PURPOSE:
        patch["purpose"] = purpose
    stored = store.upsert_call(existing | patch)
    broadcast("call_updated", {"call": stored})


@router.websocket("/stream")
async def stream(ws: WebSocket) -> None:
    """Bidirectional media loop with Twilio."""
    await ws.accept()
    agent_id = "agt-sara"
    stream_sid: str | None = None
    call_sid: str | None = None
    call_began = time.monotonic()
    transcript: list[dict] = []
    buffer = bytearray()
    silence = 0
    speaking = False
    history: list[dict[str, str]] = []
    interrupt = asyncio.Event()
    speaker: asyncio.Task | None = None

    async def say(text: str) -> None:
        """Speak a turn without blocking the receive loop."""
        nonlocal speaking, speaker
        if speaker and not speaker.done():
            return
        speech = await asyncio.to_thread(telephony.speak_mulaw, text)
        if not speech or not stream_sid:
            return
        interrupt.clear()
        speaking = True
        speaker = asyncio.create_task(_play(ws, stream_sid, speech, interrupt))

        def _done(_t: asyncio.Task) -> None:
            nonlocal speaking
            speaking = False

        speaker.add_done_callback(_done)

    try:
        while True:
            raw = await ws.receive_text()
            msg = json.loads(raw)
            event = msg.get("event")

            if event == "start":
                start = msg.get("start") or {}
                stream_sid = start.get("streamSid")
                params = start.get("customParameters") or {}
                agent_id = params.get("agentId") or agent_id
                agent = _agent(agent_id) or {}
                name = str(agent.get("name") or "সারাহ")
                call_sid = start.get("callSid") or call_sid
                direction = str(params.get("direction") or "").lower() or (
                    "outbound" if start.get("callSid") else "inbound"
                )
                log.info(
                    "call started stream=%s agent=%s call=%s direction=%s",
                    stream_sid, agent_id, call_sid, direction,
                )
                if call_sid:
                    _open_call(call_sid, agent_id, name, direction)
                asyncio.create_task(say(GREETING.format(name=name)))

            elif event == "media":
                chunk = base64.b64decode((msg.get("media") or {}).get("payload") or "")
                if not chunk:
                    continue
                if speaking:
                    if telephony.rms(chunk) > SPEECH_RMS:
                        # barge-in: stop our audio and flush Twilio's buffer
                        interrupt.set()
                        speaking = False
                        buffer.clear()
                        silence = 0
                        if stream_sid:
                            await ws.send_text(json.dumps({
                                "event": "clear",
                                "streamSid": stream_sid,
                            }))
                    continue
                buffer += chunk
                silence = 0 if telephony.rms(chunk) > SPEECH_RMS else silence + len(chunk)
                if silence < SILENCE_LIMIT and len(buffer) < MAX_TURN_BYTES:
                    continue

                audio = bytes(buffer)
                buffer.clear()
                silence = 0
                started = time.monotonic()
                text, reply, _speech = await asyncio.to_thread(
                    _turn, audio, agent_id, history
                )
                if not reply:
                    continue
                if text:
                    history.append({"role": "user", "content": text})
                    transcript.append({"role": "user", "content": text, "at": now_iso()})
                history.append({"role": "assistant", "content": reply})
                transcript.append({"role": "assistant", "content": reply, "at": now_iso()})
                log.info(
                    "turn done in %.1fs (heard %d chars, replied %d)",
                    time.monotonic() - started, len(text), len(reply),
                )
                await say(reply)

            elif event == "stop":
                log.info("call stopped stream=%s", stream_sid)
                break

    except WebSocketDisconnect:
        log.info("caller hung up stream=%s", stream_sid)
    except Exception as exc:  # never leave the socket hanging
        log.warning("stream error: %s", exc)
    finally:
        if call_sid:
            last_reply = next(
                (t["content"] for t in reversed(transcript) if t["role"] == "assistant"), ""
            )
            first_words = next(
                (t["content"] for t in transcript if t["role"] == "user"), ""
            )
            _close_call(
                call_sid,
                int(time.monotonic() - call_began),
                transcript,
                (last_reply[:400] or "No conversation"),
                purpose=(first_words[:120] or None),
            )
        if speaker and not speaker.done():
            speaker.cancel()
        try:
            await ws.close()
        except Exception:
            pass


def _turn(audio_mulaw: bytes, agent_id: str, history: list[dict[str, str]]) -> tuple[str, str, bytes]:
    """One blocking turn: hear, think, speak."""
    wav = telephony.mulaw_to_wav(audio_mulaw)
    text = voice_llm.transcribe(wav, "call.wav", "audio/wav")
    if not text.strip():
        return "", "", b""
    result = voice_llm.chat(_agent(agent_id), text, history[-8:])
    reply = str(result.get("reply") or "")
    speech = telephony.speak_mulaw(reply) if reply else b""
    return text, reply, speech
