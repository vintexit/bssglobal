"""
Voice Swarm router — SARA/RAFI/TANIA/Founder Twin agent management,
skill & country-law brain configuration, LiveKit/Twilio SIP call events,
and staff supervisory actions (listen live, whisper, warm transfer).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.security import Permission, CurrentUser, get_current_user, require_permission
from app.models.schemas import (
    CallActionResponse,
    SipEvent,
    VoiceAgent,
    VoiceAgentUpdate,
    WhisperRequest,
)
from app.services.events import broadcast
from app.services import voice_llm
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/voice-swarm", tags=["voice-swarm"])


def _get_call_or_404(call_id: str) -> dict:
    call = get_store().get_call(call_id)
    if call is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown call '{call_id}'")
    return call


# ── Agents ─────────────────────────────────────────────────────


@router.get("/agents", response_model=list[VoiceAgent])
def list_agents(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    return get_store().list_agents()


@router.patch("/agents/{agent_id}", response_model=VoiceAgent)
def update_agent(
    agent_id: str,
    payload: VoiceAgentUpdate,
    user: CurrentUser = Depends(require_permission(Permission.edit_ai_skills)),
) -> dict:
    store = get_store()
    if store.get_agent(agent_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown agent '{agent_id}'")
    fields = {key: value for key, value in payload.model_dump(by_alias=True).items() if value is not None}
    updated = store.update_agent(agent_id, **fields)
    broadcast("voice_agent_updated", {"agent": updated})
    return updated


@router.post("/agents/{agent_id}/skills/{skill}/toggle", response_model=VoiceAgent)
def toggle_skill(
    agent_id: str,
    skill: str,
    user: CurrentUser = Depends(require_permission(Permission.edit_ai_skills)),
) -> dict:
    store = get_store()
    agent = store.get_agent(agent_id)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown agent '{agent_id}'")
    skills = list(agent["enabledSkills"])
    if skill in skills:
        skills.remove(skill)
    else:
        skills.append(skill)
    updated = store.update_agent(agent_id, enabledSkills=skills)
    broadcast("voice_agent_updated", {"agent": updated})
    return updated


@router.post("/agents/{agent_id}/sync-visa-laws", response_model=VoiceAgent)
def sync_visa_laws(
    agent_id: str,
    user: CurrentUser = Depends(require_permission(Permission.sync_visa_laws)),
) -> dict:
    store = get_store()
    if store.get_agent(agent_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown agent '{agent_id}'")
    updated = store.update_agent(agent_id, visaLawsSyncedAt=now_iso())
    broadcast("voice_agent_updated", {"agent": updated})
    return updated


# ── Calls & SIP events ─────────────────────────────────────────


@router.get("/calls")
def list_calls(
    user: CurrentUser = Depends(require_permission(Permission.listen_live)),
) -> list[dict]:
    return get_store().list_calls()


@router.get("/calls/{call_id}")
def get_call(
    call_id: str, user: CurrentUser = Depends(require_permission(Permission.listen_live))
) -> dict:
    return _get_call_or_404(call_id)


@router.post("/sip-events", status_code=status.HTTP_201_CREATED)
def ingest_sip_event(
    payload: SipEvent,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    """
    Ingest a LiveKit/Twilio SIP call event (webhook-style). Creates or
    updates the live call log the cockpit listens to.
    """
    store = get_store()
    now = now_iso()
    event = payload.model_dump(by_alias=True) | {"receivedAt": now, "ingestedBy": user.id}
    store.insert_sip_event(event)

    existing = store.get_call(payload.call_id)
    record = {
        "id": payload.call_id,
        "agentId": (existing or {}).get("agentId", "agt-sara"),
        "callerName": payload.caller_name,
        "callerPhone": payload.caller_phone,
        "topic": payload.topic,
        "status": payload.status,
        "startedAt": (existing or {}).get("startedAt", now),
        "durationSeconds": payload.duration_seconds,
        "latencyMs": payload.latency_ms,
        "transcript": payload.transcript or (existing or {}).get("transcript", []),
    }
    stored = store.upsert_call(record)
    broadcast("call_updated", {"call": stored})
    return {"event": event, "call": stored}


@router.post("/calls/{call_id}/listen", response_model=CallActionResponse)
def listen_live(call_id: str, user: CurrentUser = Depends(require_permission(Permission.listen_live))) -> dict:
    call = _get_call_or_404(call_id)
    store = get_store()
    store.update_agent(call["agentId"])  # touch agent (keeps swarm state warm)
    call = store.upsert_call(call | {"listenerCount": call.get("listenerCount", 0) + 1})
    broadcast("call_updated", {"call": call})
    return {
        "callId": call_id,
        "status": call["status"],
        "detail": f"{user.id} joined live monitoring for {call['callerName']}.",
        "transcriptTail": call["transcript"][-3:],
    }


@router.post("/calls/{call_id}/whisper", response_model=CallActionResponse)
def whisper_to_call(
    call_id: str,
    payload: WhisperRequest,
    user: CurrentUser = Depends(require_permission(Permission.whisper_to_ai)),
) -> dict:
    call = _get_call_or_404(call_id)
    transcript = list(call["transcript"]) + [
        {"speaker": "staff", "text": payload.text, "atMs": call.get("durationSeconds", 0) * 1000, "whisperedBy": user.id}
    ]
    call = get_store().upsert_call(call | {"transcript": transcript})
    broadcast("call_updated", {"call": call})
    return {
        "callId": call_id,
        "status": call["status"],
        "detail": "Whisper delivered to the AI agent (customer cannot hear it).",
        "transcriptTail": transcript[-3:],
    }


@router.post("/calls/{call_id}/warm-transfer", response_model=CallActionResponse)
def warm_transfer(call_id: str, user: CurrentUser = Depends(require_permission(Permission.warm_transfer))) -> dict:
    call = _get_call_or_404(call_id)
    transcript = list(call["transcript"]) + [
        {
            "speaker": "staff",
            "text": "Warm transfer initiated — joining with full context.",
            "atMs": call.get("durationSeconds", 0) * 1000,
            "whisperedBy": user.id,
        }
    ]
    call = get_store().upsert_call(call | {"status": "transferring", "transcript": transcript})
    broadcast("call_updated", {"call": call})
    return {
        "callId": call_id,
        "status": "transferring",
        "detail": f"{user.id} is taking over the call with full AI context.",
        "transcriptTail": transcript[-3:],
    }


# ── Conversation loop (Groq brain: STT + LLM + TTS) ────────────
#
# These three routes are what make the agent talkable without any
# telephony vendor: the browser records, the backend transcribes, thinks
# and optionally speaks back.


class ChatTurn(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    agentId: str = "agt-sara"
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatTurn] = Field(default_factory=list)


class ChatReply(BaseModel):
    agentId: str
    reply: str
    provider: str
    model: str | None = None


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class TranscriptOut(BaseModel):
    text: str


@router.post("/chat", response_model=ChatReply)
def chat_turn(payload: ChatRequest, user: CurrentUser = Depends(get_current_user)) -> dict:
    """One conversational turn with a swarm agent."""
    agent = get_store().get_agent(payload.agentId)
    result = voice_llm.chat(
        agent,
        payload.message,
        [turn.model_dump() for turn in payload.history],
    )
    return {"agentId": payload.agentId, **result}


@router.post("/transcribe", response_model=TranscriptOut)
async def transcribe_turn(
    file: UploadFile = File(...),
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    """Speech to text for a recorded clip (Whisper on Groq)."""
    data = await file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty audio upload")
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Audio too large")
    text = voice_llm.transcribe(data, file.filename or "audio.webm", file.content_type or "audio/webm")
    if not text:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Speech recognition is unavailable",
        )
    return {"text": text}


@router.post("/speak")
def speak(payload: SpeakRequest, user: CurrentUser = Depends(get_current_user)) -> Response:
    """Text to speech.

    Orpheus is tried first. Until its terms are accepted in the Groq console it
    refuses, so the same edge-tts voice the phone line uses is served instead —
    that keeps the browser concierge speaking rather than returning 503.
    """
    audio = voice_llm.synthesize(payload.text)
    if audio is not None:
        data, mime = audio
        return Response(content=data, media_type=mime)

    from app.services import telephony

    mp3 = telephony.speak_mp3(payload.text)
    if mp3:
        return Response(content=mp3, media_type="audio/mpeg")

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Neural voice unavailable",
    )
