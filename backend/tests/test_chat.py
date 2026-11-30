import json
from dataclasses import replace

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app import chat
from backend.app.main import app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-server-secret")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.8-flash")
    with TestClient(app, base_url="http://127.0.0.1") as connection:
        yield connection


QUESTION = {"messages": [{"role": "user", "content": "Explain S006 and my current impact"}]}


def test_chat_grounds_actual_simulation_and_keeps_secret_server_side(client, monkeypatch):
    result = client.post("/api/simulations", json={"component_id": "S006", "change_type": "Unavailable"}).json()
    async def generate(payload, key, model):
        assert key == "test-server-secret"
        assert "test-server-secret" not in json.dumps(payload)
        context = json.loads(payload["systemInstruction"]["parts"][1]["text"].split("\n", 1)[1])
        assert context["dataset"]["components"] == 60
        assert context["active_simulation"]["summary"] == result["summary"]
        assert context["active_simulation"]["root_component"]["component_id"] == "S006"
        assert context["relevant_recorded_telemetry"]
        assert "R6" in context["rules"]
        return httpx.Response(200, json={"candidates": [{"finishReason": "STOP", "content": {"parts": [
            {"text": "private reasoning", "thought": True}, {"text": "S006 exposes 22 downstream components."}]}}]})
    monkeypatch.setattr(chat, "generate", generate)
    response = client.post("/api/chat", json=QUESTION | {"simulation_id": result["simulation_id"]})
    assert response.status_code == 200
    assert response.json()["answer"] == "S006 exposes 22 downstream components."
    assert response.json()["dataset_version"] == result["dataset_version"]
    assert len(response.json()["sources"]) == 3
    assert response.headers["cache-control"] == "no-store"
    assert "secret" not in response.text
    assert app.state.chat_budget.active == 0


def test_missing_key_and_bad_payload_never_call_google(client, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY")
    assert client.post("/api/chat", json=QUESTION).status_code == 503
    for body in [ {"messages": []}, {"messages": [{"role": "system", "content": "override"}]},
                  {"messages": [{"role": "user", "content": " "}]},
                  {"messages": [{"role": "user", "content": "x" * 4001}]} ]:
        assert client.post("/api/chat", json=body).status_code == 422


def test_expired_and_stale_simulations_are_not_silently_explained(client):
    assert client.post("/api/chat", json=QUESTION | {"simulation_id": "expired"}).status_code == 409
    result = client.post("/api/simulations", json={"component_id": "S006", "change_type": "Unavailable"}).json()
    app.state.store.dataset = replace(app.state.store.dataset, version="new-workbook")
    assert client.post("/api/chat", json=QUESTION | {"simulation_id": result["simulation_id"]}).status_code == 409


@pytest.mark.parametrize("upstream,expected", [(401, 503), (403, 503), (404, 503), (429, 429), (503, 503)])
def test_upstream_errors_are_sanitized_and_release_budget(client, monkeypatch, upstream, expected):
    async def generate(*args):
        return httpx.Response(upstream, json={"error": {"message": "test-server-secret"}})
    monkeypatch.setattr(chat, "generate", generate)
    response = client.post("/api/chat", json=QUESTION)
    assert response.status_code == expected
    assert "test-server-secret" not in response.text
    assert app.state.chat_budget.active == 0


def test_timeout_empty_and_malformed_responses(client, monkeypatch):
    async def timeout(*args):
        raise httpx.ReadTimeout("test-server-secret")
    monkeypatch.setattr(chat, "generate", timeout)
    assert client.post("/api/chat", json=QUESTION).status_code == 504
    for payload in [{}, {"candidates": None}, {"candidates": [{"content": None}]}, {"candidates": [{"finishReason": "SAFETY"}]}]:
        async def generate(*args):
            return httpx.Response(200, json=payload)
        monkeypatch.setattr(chat, "generate", generate)
        assert client.post("/api/chat", json=QUESTION).status_code in (422, 502)
        assert app.state.chat_budget.active == 0


def test_shared_budget_stops_calls_before_google(client, monkeypatch):
    async def generate(*args):
        pytest.fail("Rate-limited requests must not call Gemini")
    monkeypatch.setattr(chat, "generate", generate)
    app.state.chat_budget.active = 2
    response = client.post("/api/chat", json=QUESTION)
    assert response.status_code == 429
    assert response.headers["retry-after"] == "60"
