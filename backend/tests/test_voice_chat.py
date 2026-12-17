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


def test_speak_returns_audio_or_503(client: TestClient, monkeypatch, h):
    monkeypatch.setattr(voice_llm, "synthesize", lambda text: (b"RIFFfake", "audio/wav"))
    ok = client.post("/voice-swarm/speak", json={"text": "Hello from BSS Global"}, headers=h)
    assert ok.status_code == 200
    assert ok.headers["content-type"].startswith("audio/")

    monkeypatch.setattr(voice_llm, "synthesize", lambda text: None)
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
