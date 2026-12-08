"""The only place LLM clients are built."""
from __future__ import annotations

from langchain_openai import ChatOpenAI

from app.config import get_settings


def llm_configured() -> bool:
    s = get_settings()
    return bool(s.llm_base_url and s.llm_api_key)


def get_chat_model(session_id: str | None = None, end_user: str | None = None) -> ChatOpenAI:
    s = get_settings()
    headers: dict[str, str] = {}
    if s.cf_access_client_id and s.cf_access_client_secret:
        headers["CF-Access-Client-Id"] = s.cf_access_client_id
        headers["CF-Access-Client-Secret"] = s.cf_access_client_secret
    if session_id:
        headers["X-Session-Id"] = session_id
    if end_user:
        headers["X-End-User"] = end_user
    return ChatOpenAI(
        base_url=s.llm_base_url,
        api_key=s.llm_api_key,
        model=s.llm_model,
        timeout=s.llm_timeout_s,
        max_retries=2,
        streaming=True,
        stream_usage=True,
        default_headers=headers,
    )
