"""POST /chat — streams the Deep Agent's answer as server-sent events."""
from __future__ import annotations

import asyncio
import json
import logging
from typing import AsyncIterator, Literal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage
from pydantic import BaseModel, Field, field_validator

from app.agent.agent import build_agent
from app.agent.think import ThinkStripper
from app.agent.tools import TOOL_STATUS
from app.database.core import SessionLocal
from app.llm.client import llm_configured
from app.models.tables import ChatMessage
from app.services.analytics_service import client_ip
from app.services.rate_limit import rate_limit

log = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])

ERROR_MESSAGE = (
    "Sorry, I can't answer right now. Please email Varun at varun30ec4@gmail.com "
    "or use the contact form on the site."
)


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=80)
    messages: list[ChatTurn] = Field(min_length=1, max_length=20)

    @field_validator("messages")
    @classmethod
    def last_is_user(cls, v: list[ChatTurn]) -> list[ChatTurn]:
        if v[-1].role != "user":
            raise ValueError("last message must be from the user")
        return v


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


def _text_of(content) -> str:
    """Plain text of a message chunk's content (str, or a list of content blocks)."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(
            b if isinstance(b, str) else b.get("text", "") if b.get("type") == "text" else ""
            for b in content
        )
    return ""


def _plain(text: str) -> str:
    """The bubble shows raw text: drop markdown emphasis and heading marks."""
    return text.replace("*", "").replace("#", "")


def _store(session_id: str, role: str, content: str, ip: str | None) -> None:
    try:
        with SessionLocal() as db:
            db.add(ChatMessage(session_id=session_id, role=role, content=content, ip=ip))
            db.commit()
    except Exception:
        log.exception("failed to store chat message")


async def _events(body: ChatRequest, ip: str | None) -> AsyncIterator[str]:
    if not llm_configured():
        log.warning("chat requested but the LLM gateway is not configured")
        yield _sse({"type": "error", "message": ERROR_MESSAGE})
        return

    await asyncio.to_thread(_store, body.session_id, "user", body.messages[-1].content, ip)
    answer: list[str] = []
    try:
        agent = build_agent(body.session_id, ip)
        history = [
            HumanMessage(m.content) if m.role == "user" else AIMessage(m.content)
            for m in body.messages
        ]
        strip = ThinkStripper()
        announced: set[str] = set()
        async for chunk, meta in agent.astream({"messages": history}, stream_mode="messages"):
            if not isinstance(chunk, AIMessageChunk) or meta.get("langgraph_node") != "model":
                continue
            for call in chunk.tool_call_chunks or []:
                if call.get("name") and call["name"] not in announced:
                    announced.add(call["name"])
                    yield _sse({"type": "status", "text": TOOL_STATUS.get(call["name"], "Thinking…")})
            text = _plain(strip.feed(_text_of(chunk.content)))
            if text:
                answer.append(text)
                yield _sse({"type": "delta", "text": text})
        tail = _plain(strip.flush())
        if tail:
            answer.append(tail)
            yield _sse({"type": "delta", "text": tail})
    except Exception:
        log.exception("chat agent failed")
        yield _sse({"type": "error", "message": ERROR_MESSAGE})
        return

    final = "".join(answer).strip()
    if final:
        await asyncio.to_thread(_store, body.session_id, "assistant", final, ip)
    yield _sse({"type": "done"})


@router.post("/chat", dependencies=[Depends(rate_limit("chat", 20, 60))])
async def chat(body: ChatRequest, request: Request) -> StreamingResponse:
    return StreamingResponse(
        _events(body, client_ip(request)),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
