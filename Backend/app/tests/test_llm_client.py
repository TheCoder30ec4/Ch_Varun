from app.config import get_settings
from app.llm import client


def _set(monkeypatch, **env):
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    get_settings.cache_clear()


def test_headers_and_configured(monkeypatch):
    _set(
        monkeypatch,
        LLM_BASE_URL="https://gw.invalid/v1",
        LLM_API_KEY="k",
        CF_ACCESS_CLIENT_ID="cid",
        CF_ACCESS_CLIENT_SECRET="csecret",
    )
    try:
        assert client.llm_configured()
        m = client.get_chat_model("sess1", "1.2.3.4")
        h = m.default_headers
        assert h["CF-Access-Client-Id"] == "cid"
        assert h["CF-Access-Client-Secret"] == "csecret"
        assert h["X-Session-Id"] == "sess1"
        assert h["X-End-User"] == "1.2.3.4"
        assert m.streaming and m.max_retries == 2
        bare = client.get_chat_model().default_headers
        assert "X-Session-Id" not in bare and "X-End-User" not in bare
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_no_cf_headers_when_unset(monkeypatch):
    _set(monkeypatch, LLM_BASE_URL="https://gw.invalid/v1", LLM_API_KEY="k",
         CF_ACCESS_CLIENT_ID="", CF_ACCESS_CLIENT_SECRET="")
    try:
        assert "CF-Access-Client-Id" not in client.get_chat_model().default_headers
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_not_configured(monkeypatch):
    _set(monkeypatch, LLM_BASE_URL="", LLM_API_KEY="")
    try:
        assert not client.llm_configured()
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()
