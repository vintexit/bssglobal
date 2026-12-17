"""Voice conversation loop — chat, transcribe and speak routes.

The Groq client is stubbed so CI never needs a network or an API key.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.security import Role
from app.services import voice_llm


@pytest.fixture()
def h(auth_headers):
    """Signed-in client token — these routes need a real caller."""
    return auth_headers(Role.client, "cli-test")


@pytest.fixture()
def stubbed(monkeypatch):
    """Replace the Groq calls with deterministic fakes."""
    calls: dict[str, object] = {}

    def fake_chat(agent, message, history=None):
        calls["agent"] = agent
        calls["message"] = message
        calls["history"] = history
        return {"reply": "Namaskar, ami SARA. Kon deshe jete chan?", "provider": "groq", "model": "stub"}

    monkeypatch.setattr(voice_llm, "chat", fake_chat)
    return calls


def test_chat_returns_agent_reply(client: TestClient, stubbed, h):
    res = client.post(
        "/voice-swarm/chat",
        json={"agentId": "agt-sara", "message": "Maldives e-visa lagbe?"},
        headers=h,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["agentId"] == "agt-sara"
    assert body["provider"] == "groq"
    assert "SARA" in body["reply"]
    assert stubbed["message"] == "Maldives e-visa lagbe?"


def test_chat_keeps_history_and_rejects_empty_message(client: TestClient, stubbed, h):
    ok = client.post(
        "/voice-swarm/chat",
        json={
            "agentId": "agt-rafi",
            "message": "And the documents?",
            "history": [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello"}],
        },
        headers=h,
    )
    assert ok.status_code == 200
    assert len(stubbed["history"]) == 2

    empty = client.post("/voice-swarm/chat", json={"agentId": "agt-sara", "message": ""}, headers=h)
    assert empty.status_code == 422


def test_chat_unknown_agent_still_answers(client: TestClient, stubbed, h):
    res = client.post("/voice-swarm/chat", json={"agentId": "agt-nobody", "message": "Hello"}, headers=h)
    assert res.status_code == 200
    assert res.json()["agentId"] == "agt-nobody"


def test_transcribe_returns_text(client: TestClient, monkeypatch, h):
    monkeypatch.setattr(voice_llm, "transcribe", lambda data, name, ctype: "amar passport expire hoyeche")
    res = client.post(
        "/voice-swarm/transcribe",
        files={"file": ("clip.webm", b"fake-audio-bytes", "audio/webm")},
        headers=h,
    )
    assert res.status_code == 200
    assert res.json()["text"] == "amar passport expire hoyeche"


def test_transcribe_unavailable_is_503(client: TestClient, monkeypatch, h):
    monkeypatch.setattr(voice_llm, "transcribe", lambda data, name, ctype: "")
    res = client.post(
        "/voice-swarm/transcribe",
        files={"file": ("clip.webm", b"fake-audio-bytes", "audio/webm")},
        headers=h,
    )
    assert res.status_code == 503


def test_transcribe_rejects_empty_upload(client: TestClient, monkeypatch, h):
    monkeypatch.setattr(voice_llm, "transcribe", lambda data, name, ctype: "x")
    res = client.post("/voice-swarm/transcribe", files={"file": ("clip.webm", b"", "audio/webm")}, headers=h)
    assert res.status_code == 400


def test_speak_uses_orpheus_then_the_edge_voice(client: TestClient, monkeypatch, h):
    from app.services import telephony

    monkeypatch.setattr(voice_llm, "synthesize", lambda text: (b"RIFFfake", "audio/wav"))
    ok = client.post("/voice-swarm/speak", json={"text": "Hello from BSS Global"}, headers=h)
    assert ok.status_code == 200
    assert ok.headers["content-type"].startswith("audio/")

    # Orpheus refuses until its terms are accepted; the browser must still speak.
    monkeypatch.setattr(voice_llm, "synthesize", lambda text: None)
    monkeypatch.setattr(telephony, "speak_mp3", lambda text: b"ID3fake")
    fallback = client.post("/voice-swarm/speak", json={"text": "Hello"}, headers=h)
    assert fallback.status_code == 200
    assert fallback.headers["content-type"] == "audio/mpeg"

    monkeypatch.setattr(telephony, "speak_mp3", lambda text: b"")
    down = client.post("/voice-swarm/speak", json={"text": "Hello"}, headers=h)
    assert down.status_code == 503


def test_health_reports_voice_brain(client: TestClient):
    body = client.get("/health").json()
    assert "groq" in body["integrations"]
    assert body["integrations"]["voice_stack"] in {"groq", "simulated"}


def test_twiml_hands_the_call_to_the_stream(client):
    """The caller should hear the agent's own Bangla greeting, not a US-English
    Polly preamble, and the line should hang up when the stream ends."""
    res = client.get("/voice-swarm/twiml?agentId=agt-sara")

    assert res.status_code == 200
    body = res.text
    assert "<Stream" in body and "wss://" in body
    assert 'value="agt-sara"' in body
    assert "<Say" not in body  # no robot preamble before the agent speaks
    assert "<Hangup/>" in body  # no 60 s of dead air after the stream


def _signed(client, path: str, data: dict):
    """POST like Twilio does: signed with the auth token over the exact URL."""
    import base64
    import hashlib
    import hmac

    from app.core.config import get_settings

    url = f"http://testserver{path}"
    token = get_settings().twilio_auth_token or ""
    payload = url + "".join(f"{key}{data[key]}" for key in sorted(data))
    sig = base64.b64encode(
        hmac.new(token.encode(), payload.encode("utf-8"), hashlib.sha1).digest()
    ).decode()
    return client.post(path, data=data, headers={"X-Twilio-Signature": sig})


def test_twilio_status_and_recording_build_call_history(client):
    """Twilio's callbacks must leave a complete history row: who, when, how
    long, how it ended and where the recording is."""
    sid = "CAhistory0001"

    _signed(
        client,
        "/voice-swarm/twilio/status",
        data={
            "CallSid": sid,
            "CallStatus": "completed",
            "CallDuration": "42",
            "From": "+8801932401990",
            "To": "+14782803587",
            "Direction": "inbound",
        },
    )
    _signed(
        client,
        "/voice-swarm/twilio/recording",
        data={
            "CallSid": sid,
            "RecordingUrl": "https://api.twilio.com/2010-04-01/Accounts/x/Recordings/RE1",
            "RecordingDuration": "41",
        },
    )

    from app.services.store import get_store

    call = get_store().get_call(sid)
    assert call is not None
    assert call["status"] == "completed"
    assert call["durationSeconds"] == 42
    assert call["direction"] == "inbound"
    assert call["endedAt"]
    assert call["recordingUrl"].endswith(".mp3")
    assert call["recordingDurationSeconds"] == 41


def test_twilio_callbacks_reject_unsigned_writes(client, monkeypatch):
    """Without a valid signature the history endpoints are not writable."""
    from app.core.config import get_settings

    settings = get_settings()
    monkeypatch.setattr(settings, "twilio_auth_token", "secret-token", raising=False)

    res = client.post(
        "/voice-swarm/twilio/status",
        data={"CallSid": "CAforged", "CallStatus": "completed"},
    )

    assert res.status_code == 403
