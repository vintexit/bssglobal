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

from fastapi import APIRouter, Depends, HTTPException, Request, WebSocket, WebSocketDisconnect, status
from fastapi.responses import Response

from app.core.config import get_settings
from app.core.security import CurrentUser, Permission, require_permission
from app.services import telephony, voice_llm
from app.services.store import get_store

log = logging.getLogger(__name__)

router = APIRouter(prefix="/voice-swarm", tags=["telephony"])

SILENCE_LIMIT = 12000  # bytes of mu-law (~1.5 s) that close a turn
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
    base = get_settings().public_base_url
    result = telephony.place_call(to, agent_id, base)
    if not result.get("ok"):
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=result.get("detail", "call failed"))
    return result


@router.websocket("/stream")
async def stream(ws: WebSocket) -> None:
    """Bidirectional media loop with Twilio."""
    await ws.accept()
    agent_id = "agt-sara"
    stream_sid: str | None = None
    buffer = bytearray()
    silence = 0
    speaking = False
    history: list[dict[str, str]] = []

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
                log.info("call started stream=%s agent=%s", stream_sid, agent_id)

            elif event == "media":
                if speaking:
                    continue  # do not transcribe our own voice
                chunk = base64.b64decode((msg.get("media") or {}).get("payload") or "")
                if not chunk:
                    continue
                buffer += chunk
                silence = 0 if telephony.rms(chunk) > SPEECH_RMS else silence + len(chunk)
                if silence < SILENCE_LIMIT and len(buffer) < MAX_TURN_BYTES:
                    continue

                audio = bytes(buffer)
                buffer.clear()
                silence = 0
                text, reply, speech = await asyncio.to_thread(
                    _turn, audio, agent_id, history
                )
                if not reply:
                    continue
                if text:
                    history.append({"role": "user", "content": text})
                history.append({"role": "assistant", "content": reply})

                if speech and stream_sid:
                    speaking = True
                    try:
                        for payload in telephony.frames(speech):
                            await ws.send_text(json.dumps({
                                "event": "media",
                                "streamSid": stream_sid,
                                "media": {"payload": payload},
                            }))
                        await ws.send_text(json.dumps({
                            "event": "mark",
                            "streamSid": stream_sid,
                            "mark": {"name": "turn"},
                        }))
                    finally:
                        speaking = False

            elif event == "stop":
                log.info("call stopped stream=%s", stream_sid)
                break

    except WebSocketDisconnect:
        log.info("caller hung up stream=%s", stream_sid)
    except Exception as exc:  # never leave the socket hanging
        log.warning("stream error: %s", exc)
    finally:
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
