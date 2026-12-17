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
from app.services.store import get_store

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
    base = get_settings().public_base_url
    result = telephony.place_call(to, agent_id, base)
    if not result.get("ok"):
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=result.get("detail", "call failed"))
    return result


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
                log.info("call started stream=%s agent=%s", stream_sid, agent_id)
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
                history.append({"role": "assistant", "content": reply})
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
