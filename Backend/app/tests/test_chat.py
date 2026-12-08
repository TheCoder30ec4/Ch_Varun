import json

import pytest
from langchain_core.messages import AIMessageChunk

from app.agent.think import ThinkStripper
from app.controllers import chat_controller
from app.database.core import SessionLocal
from app.models.tables import ChatMessage


def _strip(chunks):
    s = ThinkStripper()
    return "".join(s.feed(c) for c in chunks) + s.flush()


def test_think_whole_block():
    assert _strip(["<think>secret</think>Hello"]) == "Hello"


@pytest.mark.parametrize("n", [1, 2, 3, 5])
def test_think_split_everywhere(n):
    text = "<think>reasoning here</think>Answer <b>ok</b> done"
    chunks = [text[i : i + n] for i in range(0, len(text), n)]
    assert _strip(chunks) == "Answer <b>ok</b> done"


def test_think_unfinished_dropped_and_partial_tag_released():
    assert _strip(["Hi <think>never closed"]) == "Hi "
    assert _strip(["a < b <thi"]) == "a < b <thi"


class StubAgent:
    def __init__(self, script):
        self.script = script

    async def astream(self, payload, stream_mode):
        assert stream_mode == "messages"
        for chunk, node in self.script:
            yield chunk, {"langgraph_node": node}


def _events(resp):
    return [json.loads(l[6:]) for l in resp.text.split("\n\n") if l.startswith("data: ")]


def _body(**kw):
    return {"session_id": "s1", "messages": [{"role": "user", "content": "Where does he work?"}], **kw}


def _patch(monkeypatch, script):
    monkeypatch.setattr(chat_controller, "llm_configured", lambda: True)
    monkeypatch.setattr(chat_controller, "build_agent", lambda *a, **k: StubAgent(script))


def test_stream_sequence_and_storage(client, monkeypatch):
    tool_call = AIMessageChunk(
        content="",
        tool_call_chunks=[{"name": "search_portfolio", "args": "", "id": "1", "index": 0}],
    )
    script = [
        (tool_call, "model"),
        (AIMessageChunk(content="<think>plan"), "model"),
        (AIMessageChunk(content="</think>He works "), "model"),
        (AIMessageChunk(content="at X."), "model"),
        (AIMessageChunk(content="TOOL OUTPUT LEAK"), "tools"),
    ]
    _patch(monkeypatch, script)
    r = client.post("/chat", json=_body())
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/event-stream")
    assert r.headers["cache-control"] == "no-cache"
    assert r.headers["x-accel-buffering"] == "no"
    ev = _events(r)
    assert [e["type"] for e in ev] == ["status", "delta", "delta", "done"]
    assert "".join(e["text"] for e in ev if e["type"] == "delta") == "He works at X."
    with SessionLocal() as db:
        rows = db.query(ChatMessage).all()
        got = {(m.role, m.content, m.session_id) for m in rows}
    assert got == {("user", "Where does he work?", "s1"), ("assistant", "He works at X.", "s1")}


def test_not_configured_emits_error(client, monkeypatch):
    monkeypatch.setattr(chat_controller, "llm_configured", lambda: False)
    ev = _events(client.post("/chat", json=_body()))
    assert len(ev) == 1 and ev[0]["type"] == "error"
    assert "varun30ec4@gmail.com" in ev[0]["message"]


def test_agent_exception_emits_error(client, monkeypatch):
    class Boom:
        async def astream(self, *a, **k):
            raise RuntimeError("gateway down")
            yield

    monkeypatch.setattr(chat_controller, "llm_configured", lambda: True)
    monkeypatch.setattr(chat_controller, "build_agent", lambda *a, **k: Boom())
    ev = _events(client.post("/chat", json=_body()))
    assert [e["type"] for e in ev] == ["error"]


@pytest.mark.parametrize(
    "bad",
    [
        {},
        {"session_id": "s", "messages": []},
        {"session_id": "s", "messages": [{"role": "assistant", "content": "hi"}]},
        {"session_id": "s", "messages": [{"role": "user", "content": "x" * 2001}]},
        {"session_id": "x" * 81, "messages": [{"role": "user", "content": "hi"}]},
        {"session_id": "s", "messages": [{"role": "system", "content": "hi"}]},
    ],
)
def test_validation_422(client, bad):
    assert client.post("/chat", json=bad).status_code == 422


def test_rate_limited(client, monkeypatch):
    monkeypatch.setattr(chat_controller, "llm_configured", lambda: False)
    codes = [client.post("/chat", json=_body()).status_code for _ in range(21)]
    assert codes[:20] == [200] * 20 and codes[20] == 429


def test_real_agent_graph_with_scripted_model(client, monkeypatch):
    """Run the real deepagents graph with a scripted chat model to confirm node names."""
    from langchain_core.language_models.chat_models import BaseChatModel
    from langchain_core.messages import AIMessage
    from langchain_core.outputs import ChatGeneration, ChatGenerationChunk, ChatResult

    class Scripted(BaseChatModel):
        step: int = 0

        @property
        def _llm_type(self):
            return "scripted"

        def bind_tools(self, tools, **kw):
            return self

        def _generate(self, *a, **k):
            raise NotImplementedError

        def _stream(self, messages, stop=None, run_manager=None, **kw):
            self.step += 1
            if self.step == 1:
                yield ChatGenerationChunk(message=AIMessageChunk(
                    content="",
                    tool_call_chunks=[{"name": "read_resume", "args": "{}", "id": "c1", "index": 0}],
                ))
            else:
                yield ChatGenerationChunk(message=AIMessageChunk(content="<think>x</think>Hi "))
                yield ChatGenerationChunk(message=AIMessageChunk(content="there"))

    from deepagents import create_deep_agent
    from app.agent import tools as agent_tools

    monkeypatch.setattr("app.knowledge.search.resume_text", lambda db: "resume text")
    agent = create_deep_agent(model=Scripted(), tools=agent_tools.TOOLS, system_prompt="x")
    monkeypatch.setattr(chat_controller, "llm_configured", lambda: True)
    monkeypatch.setattr(chat_controller, "build_agent", lambda *a, **k: agent)
    ev = _events(client.post("/chat", json=_body()))
    assert [e["type"] for e in ev] == ["status", "delta", "delta", "done"]
    assert ev[0]["text"] == "Reading my resume…"
    assert "".join(e["text"] for e in ev if e["type"] == "delta") == "Hi there"


def test_guard_stops_a_model_that_always_calls_tools(client, monkeypatch):
    """gemma4:e2b calls a tool on every turn while tools are bound; the guard must end the loop."""
    from langchain_core.language_models.chat_models import BaseChatModel
    from langchain_core.outputs import ChatGenerationChunk

    from deepagents import create_deep_agent
    from app.agent import tools as agent_tools
    from app.agent.agent import SYSTEM_PROMPT
    from app.agent.guard import SiteAgentGuard

    seen_tools: list[list[str]] = []

    class Stubborn(BaseChatModel):
        tool_names: list[str] = []

        @property
        def _llm_type(self):
            return "stubborn"

        def bind_tools(self, tools, **kw):
            return self.model_copy(update={"tool_names": [getattr(t, "name", None) or t["function"]["name"] if isinstance(t, dict) else t.name for t in tools]})

        def _generate(self, *a, **k):
            raise NotImplementedError

        def _stream(self, messages, stop=None, run_manager=None, **kw):
            seen_tools.append(list(self.tool_names))
            if self.tool_names:
                yield ChatGenerationChunk(message=AIMessageChunk(
                    content="",
                    tool_call_chunks=[{"name": "read_resume", "args": "{}", "id": f"c{len(seen_tools)}", "index": 0}],
                ))
            else:
                yield ChatGenerationChunk(message=AIMessageChunk(content="He is an **AI engineer**."))

    monkeypatch.setattr("app.knowledge.search.resume_text", lambda db: "resume text")
    names = {t.name for t in agent_tools.TOOLS}
    agent = create_deep_agent(model=Stubborn(), tools=agent_tools.TOOLS, system_prompt=SYSTEM_PROMPT,
                              middleware=[SiteAgentGuard(names, SYSTEM_PROMPT)])
    monkeypatch.setattr(chat_controller, "llm_configured", lambda: True)
    monkeypatch.setattr(chat_controller, "build_agent", lambda *a, **k: agent)

    ev = _events(client.post("/chat", json=_body()))
    assert [e["type"] for e in ev] == ["status", "delta", "done"]  # one status despite repeats
    assert ev[1]["text"] == "He is an AI engineer."  # markdown stripped
    assert len(seen_tools) <= 4
    assert all(set(ts) <= names for ts in seen_tools)  # built-in deepagents tools hidden
    assert seen_tools[-1] == []


def test_prompt_speaks_as_varun_and_stays_short():
    from app.agent.agent import SYSTEM_PROMPT
    from app.agent.tools import _HEADER

    assert "first person" in SYSTEM_PROMPT
    assert "third person" not in SYSTEM_PROMPT
    assert "1 to 3 short sentences" in SYSTEM_PROMPT
    assert "first person" in _HEADER and "third person" not in _HEADER
