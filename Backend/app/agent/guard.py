"""Middleware that keeps the Deep Agent finite and focused on small gateway models.

Small models (gemma4:e2b) call a tool on every turn while tools are bound, even
after they already have the answer, and ignore tool_choice="none". So:
- the model only sees our site tools and our system prompt (deepagents' built-in
  filesystem/todo/subagent tools and their prompt text only confuse a 2B model);
- after MAX_TOOL_ROUNDS tool rounds, or when the model repeats a call it already
  made, the model is called again with no tools and has to answer.
"""
from __future__ import annotations

import json

from langchain.agents.middleware import AgentMiddleware
from langchain_core.messages import AIMessage, HumanMessage

MAX_TOOL_ROUNDS = 2


def _key(call: dict) -> tuple[str, str]:
    return call["name"], json.dumps(call.get("args") or {}, sort_keys=True, default=str)


def _this_turn(messages: list) -> list:
    """Messages after the visitor's latest question."""
    for i in range(len(messages) - 1, -1, -1):
        if isinstance(messages[i], HumanMessage):
            return messages[i + 1:]
    return messages


def _last_ai(response) -> AIMessage | None:
    result = getattr(response, "result", None)
    msgs = result if isinstance(result, list) else [response]
    return next((m for m in reversed(msgs) if isinstance(m, AIMessage)), None)


class SiteAgentGuard(AgentMiddleware):
    def __init__(self, tool_names: set[str], system_prompt: str):
        super().__init__()
        self.tool_names = tool_names
        self.system_prompt = system_prompt

    def _focus(self, request):
        tools = [t for t in request.tools if getattr(t, "name", None) in self.tool_names]
        return request.override(tools=tools, system_prompt=self.system_prompt)

    def _plan(self, request):
        """(focused request, calls already made this turn, must answer now?)"""
        turn = _this_turn(request.messages)
        calls = [c for m in turn if isinstance(m, AIMessage) for c in m.tool_calls]
        rounds = sum(1 for m in turn if isinstance(m, AIMessage) and m.tool_calls)
        return self._focus(request), {_key(c) for c in calls}, rounds >= MAX_TOOL_ROUNDS

    @staticmethod
    def _repeats(response, seen: set) -> bool:
        ai = _last_ai(response)
        return bool(ai and ai.tool_calls and all(_key(c) in seen for c in ai.tool_calls))

    def wrap_model_call(self, request, handler):
        req, seen, done = self._plan(request)
        if done:
            return handler(req.override(tools=[]))
        response = handler(req)
        return handler(req.override(tools=[])) if self._repeats(response, seen) else response

    async def awrap_model_call(self, request, handler):
        req, seen, done = self._plan(request)
        if done:
            return await handler(req.override(tools=[]))
        response = await handler(req)
        return await handler(req.override(tools=[])) if self._repeats(response, seen) else response
