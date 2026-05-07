from google.adk.agents import LlmAgent
from google.adk.sessions import BaseSessionService
from google.adk.runners import Runner
from google.adk.agents.context_cache_config import ContextCacheConfig
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.adk.apps import App
from google.genai import types
from typing import Optional, Type, TypeVar, AsyncGenerator, Any, Callable, Awaitable, Union
from dataclasses import dataclass
from enum import Enum
import inspect
import logging
import json

logger = logging.getLogger(__name__)

T = TypeVar("T")
EventHandler = Callable[["AgentEvent"], Union[None, Awaitable[None]]]


class EventType(str, Enum):
    TEXT         = "text"
    THOUGHT      = "thought"
    TOOL_CALL    = "tool_call"
    TOOL_RESULT  = "tool_result"
    AGENT_SWITCH = "agent_switch"
    DONE         = "done"


@dataclass
class AgentEvent:
    type: EventType
    data: Any
    author: str = ""
    partial: bool = False   # True for incremental chunks during streaming


async def _ensure_session(
    session_id: str,
    session_service: BaseSessionService,
    APP_NAME: str,
    USER_ID: str,
) -> None:
    existing = await session_service.list_sessions(app_name=APP_NAME, user_id=USER_ID)
    ids = [s.id for s in (existing.sessions or [])]
    if session_id not in ids:
        await session_service.create_session(
            app_name=APP_NAME, user_id=USER_ID, session_id=session_id
        )
        logger.debug("Created new session: %s", session_id)
    else:
        logger.debug("Reusing existing session: %s", session_id)


async def list_sessions(
    session_service: BaseSessionService, APP_NAME: str, USER_ID: str
) -> list[str]:
    existing = await session_service.list_sessions(app_name=APP_NAME, user_id=USER_ID)
    return [s.id for s in (existing.sessions or [])]


def _parse_structured(raw: Any, output_schema: Optional[Type[T]]) -> Optional[T]:
    if not raw:
        return None
    data = raw if isinstance(raw, dict) else json.loads(raw)
    if output_schema is None:
        return data
    if hasattr(output_schema, "model_validate"):
        return output_schema.model_validate(data)
    if hasattr(output_schema, "parse_obj"):
        return output_schema.parse_obj(data)
    return output_schema(**data)


async def agent_runner(
    agent: LlmAgent,
    user_input: str,
    session_id: str,
    session_service: BaseSessionService,
    APP_NAME: str,
    USER_ID: str,
    output_schema: Optional[Type[T]] = None,
    stream: bool = False,
) -> AsyncGenerator[AgentEvent, None]:
    """Stream AgentEvents as the agent runs.

    Emits TEXT, THOUGHT, TOOL_CALL, TOOL_RESULT, AGENT_SWITCH, and a final
    DONE event whose data is ``(text, structured)``. For non-streaming use,
    call :func:`run_agent` instead.

    When ``stream=True``, ADK runs in SSE mode and TEXT events fire
    per-chunk (``event.partial=True``). A final non-partial TEXT event
    carries the fully aggregated response. The DONE event's ``text``
    always reflects the complete final response.
    """
    
    app = App(
        name=APP_NAME,
        root_agent=agent,
        context_cache_config=ContextCacheConfig(
            ttl_seconds=3600,
            cache_intervals=100,
            min_tokens=10000,
        ),
    )
    await _ensure_session(session_id, session_service, APP_NAME, USER_ID)

    runner = Runner(app=app, session_service=session_service)
    message = types.Content(role="user", parts=[types.Part(text=user_input)])

    run_config = RunConfig(
        streaming_mode=StreamingMode.SSE if stream else StreamingMode.NONE,
    )

    final_response = ""
    author = ""
    prev_author = ""
    root_name = getattr(agent, "name", "") or ""

    async for event in runner.run_async(
        user_id=USER_ID,
        session_id=session_id,
        new_message=message,
        run_config=run_config,
    ):
        author = getattr(event, "author", "") or ""

        if author and author != prev_author:
            yield AgentEvent(
                type=EventType.AGENT_SWITCH,
                data={
                    "from": prev_author or None,
                    "to": author,
                    "is_sub_agent": bool(prev_author) and author != root_name,
                },
                author=author,
            )
            prev_author = author

        for call in (event.get_function_calls() or []) if hasattr(event, "get_function_calls") else []:
            yield AgentEvent(
                type=EventType.TOOL_CALL,
                data={"name": call.name, "args": call.args},
                author=author,
            )

        for resp in (event.get_function_responses() or []) if hasattr(event, "get_function_responses") else []:
            yield AgentEvent(
                type=EventType.TOOL_RESULT,
                data={"name": resp.name, "response": resp.response},
                author=author,
            )

        is_partial = bool(getattr(event, "partial", False))

        if event.content and event.content.parts:
            for part in event.content.parts:
                if getattr(part, "thought", False) and part.text:
                    yield AgentEvent(
                        type=EventType.THOUGHT, data=part.text,
                        author=author, partial=is_partial,
                    )
                elif part.text and part.text.strip():
                    yield AgentEvent(
                        type=EventType.TEXT, data=part.text,
                        author=author, partial=is_partial,
                    )
                    # Accumulate only the final (non-partial) final-response event.
                    if event.is_final_response() and not is_partial:
                        final_response += part.text

    structured: Optional[T] = None
    if agent.output_key:
        session = await session_service.get_session(
            app_name=APP_NAME, user_id=USER_ID, session_id=session_id
        )
        structured = _parse_structured(session.state.get(agent.output_key), output_schema)

    yield AgentEvent(
        type=EventType.DONE,
        data=(final_response.strip(), structured),
        author=author,
    )


async def run_agent(
    agent: LlmAgent,
    user_input: str,
    session_id: str,
    session_service: BaseSessionService,
    APP_NAME: str,
    USER_ID: str,
    output_schema: Optional[Type[T]] = None,
    on_event: Optional[EventHandler] = None,
    think: Optional[Union[bool, str]] = None,
    stream: bool = False,
) -> tuple[str, Optional[T]]:
    """Plug-and-play runner. Returns ``(text, structured)``.

    Args:
        agent:           Any LlmAgent (tools, sub_agents, output_key, etc.).
        user_input:      User's message.
        session_id:      Session to continue (auto-created if missing).
        session_service: ADK session service.
        APP_NAME:        App name for session scoping.
        USER_ID:         User identifier for session scoping.
        output_schema:   Optional Pydantic / dataclass to validate
                         ``agent.output_key`` payload into.
        on_event:        Optional sync or async callback invoked for every
                         streamed AgentEvent. Pair with :func:`log_events`
                         for a ready-made trace printer.
        think:           Per-call override for the model's ``think``
                         attribute (e.g. ``True``/``False``,
                         ``"low"/"medium"/"high"``). Applied to the agent's
                         model and any sub-agents whose models expose it.
    """
    if think is not None:
        for a in [agent, *(getattr(agent, "sub_agents", None) or [])]:
            m = getattr(a, "model", None)
            if m is not None and hasattr(m, "think"):
                m.think = think

    text: str = ""
    structured: Optional[T] = None

    async for event in agent_runner(
        agent=agent,
        user_input=user_input,
        session_id=session_id,
        session_service=session_service,
        APP_NAME=APP_NAME,
        USER_ID=USER_ID,
        output_schema=output_schema,
        stream=stream,
    ):
        if on_event is not None:
            result = on_event(event)
            if inspect.isawaitable(result):
                await result

        if event.type == EventType.DONE:
            text, structured = event.data

    return text, structured


@dataclass
class AgentContext:
    """Bundles the repeated session plumbing (session_service + app/user IDs).

    Build once at app startup, then call ``ctx.run(agent, user_input, session_id, ...)``
    or ``ctx.stream(...)`` from any node without repeating the scaffolding.
    """
    session_service: BaseSessionService
    app_name: str
    user_id: str

    async def run(
        self,
        agent: LlmAgent,
        user_input: str,
        session_id: str,
        *,
        output_schema: Optional[Type[T]] = None,
        on_event: Optional[EventHandler] = None,
        think: Optional[Union[bool, str]] = None,
        stream: bool = False,
    ) -> tuple[str, Optional[T]]:
        return await run_agent(
            agent=agent,
            user_input=user_input,
            session_id=session_id,
            session_service=self.session_service,
            APP_NAME=self.app_name,
            USER_ID=self.user_id,
            output_schema=output_schema,
            on_event=on_event,
            think=think,
            stream=stream,
        )

    def stream(
        self,
        agent: LlmAgent,
        user_input: str,
        session_id: str,
        *,
        output_schema: Optional[Type[T]] = None,
        mode: str = "event",
    ) -> AsyncGenerator[AgentEvent, None]:
        """Stream AgentEvents.

        ``mode="event"`` — yields one event per ADK step (non-partial).
        ``mode="token"`` — enables ADK SSE; TEXT events fire per chunk with
                           ``partial=True`` and a final non-partial TEXT event
                           carries the full aggregated response.
        """
        return agent_runner(
            agent=agent,
            user_input=user_input,
            session_id=session_id,
            session_service=self.session_service,
            APP_NAME=self.app_name,
            USER_ID=self.user_id,
            output_schema=output_schema,
            stream=(mode == "token"),
        )

    async def sessions(self) -> list[str]:
        return await list_sessions(self.session_service, self.app_name, self.user_id)


def log_events(
    *,
    text: bool = False,
    thoughts: bool = True,
    tools: bool = True,
    switches: bool = True,
) -> EventHandler:
    """Build an on_event handler that prints a human-readable trace.

    Flags:
        text     — print streamed text chunks (off by default).
        thoughts — print THOUGHT events.
        tools    — print TOOL_CALL and TOOL_RESULT events.
        switches — print "Sub-agent X is being used" on AGENT_SWITCH.
    """
    # Closure state to avoid printing both streamed chunks AND the final
    # aggregated text (ADK emits both when stream=True).
    saw_partial_text = [False]

    def _handler(event: AgentEvent) -> None:
        t = event.type
        if t is EventType.AGENT_SWITCH and switches:
            info = event.data
            if info.get("is_sub_agent"):
                print(f"[log] Sub-agent '{info['to']}' is being used "
                      f"(delegated from '{info['from']}')")
            else:
                print(f"[log] Agent '{info['to']}' is running")
        elif t is EventType.TOOL_CALL and tools:
            name, args = event.data["name"], event.data["args"]
            if name == "transfer_to_agent":
                target = (args or {}).get("agent_name", "?")
                print(f"[log] '{event.author}' is transferring to sub-agent '{target}'")
            else:
                print(f"[log] '{event.author}' calling tool '{name}' with {args}")
        elif t is EventType.TOOL_RESULT and tools:
            print(f"[log] tool '{event.data['name']}' returned: {event.data['response']}")
        elif t is EventType.THOUGHT and thoughts:
            print(f"[log] '{event.author}' thinking: {event.data}")
        elif t is EventType.TEXT and text:
            if event.partial:
                saw_partial_text[0] = True
                print(event.data, end="", flush=True)
            elif not saw_partial_text[0]:
                # Non-streaming mode: no partials ever arrived, so print the
                # single final text directly.
                print(event.data, end="", flush=True)
            # else: we already streamed this content chunk-by-chunk; skip
            # the final aggregate to avoid double-printing.

    return _handler


def event_to_dict(event: AgentEvent) -> dict:
    """Serialise an AgentEvent into a JSON-friendly dict."""
    if event.type is EventType.DONE:
        text, structured = event.data
        body = {"text": text, "structured": structured}
    else:
        body = event.data
    return {
        "type": event.type.value,
        "author": event.author,
        "partial": event.partial,
        "data": body,
    }


async def ndjson_lines(
    events: AsyncGenerator[AgentEvent, None],
) -> AsyncGenerator[str, None]:
    """Wrap a stream of AgentEvents as newline-delimited JSON lines.

    Ready for FastAPI ``StreamingResponse(media_type="application/x-ndjson")``.
    """
    async for event in events:
        yield json.dumps(event_to_dict(event), default=str) + "\n"


async def sse_lines(
    events: AsyncGenerator[AgentEvent, None],
) -> AsyncGenerator[str, None]:
    """Wrap a stream of AgentEvents as Server-Sent Events frames.

    Ready for FastAPI ``StreamingResponse(media_type="text/event-stream")``.
    Emits a terminal ``event: done`` marker after the DONE event.
    """
    async for event in events:
        payload = json.dumps(event_to_dict(event), default=str)
        yield f"event: {event.type.value}\ndata: {payload}\n\n"
        if event.type is EventType.DONE:
            yield "event: close\ndata: {}\n\n"
